// Recordings: real `claude -p` runs saved so a replay can run with no model.
//
// A recording counts only when both hold:
// 1. its first line is the stream-json init event Claude Code prints, with claude_code_version,
//    session_id and apiKeySource (any login counts: a plan or an API key);
// 2. its sha256 is listed in finished/recordings/manifest.json, which save-session writes.
// A hand-written file has no manifest entry, and an edited file no longer matches its hash.
// The manifest's own sha256 sits in docs/recordings.lock, outside finished/, so a changed
// manifest shows up as a second changed file in review, and a stale lock fails every recording.
import { createHash } from "node:crypto";
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

export const RECORDINGS = "finished/recordings";
export const MANIFEST = "manifest.json";
export const LOCK = "docs/recordings.lock";

// The lock that belongs to a recordings folder at <root>/finished/recordings.
const lockOf = (recordingsDir: string) => join(recordingsDir, "..", "..", LOCK);

// Null when the lock holds the manifest's sha256. A folder with no lock beside it (a test
// fixture) is not checked here; tests/recordings-lock.test.ts requires the repo's own lock.
export function lockProblem(recordingsDir: string): string | null {
  const lock = lockOf(recordingsDir);
  if (!existsSync(lock)) return null;
  const manifest = join(recordingsDir, MANIFEST);
  const actual = existsSync(manifest) ? sha256(readFileSync(manifest)) : "none";
  const pinned = readFileSync(lock, "utf8").trim();
  if (pinned !== actual)
    return `${MANIFEST} does not match ${LOCK}: save the recording again with bun run save-session`;
  return null;
}

export function writeLock(recordingsDir: string): void {
  const manifest = readFileSync(join(recordingsDir, MANIFEST));
  writeFileSync(lockOf(recordingsDir), `${sha256(manifest)}\n`);
}

export type ManifestEntry = {
  file: string;
  sha256: string;
  claudeCodeVersion?: string;
  savedAt?: string;
};

export const sha256 = (bytes: string | Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");

export function readManifest(recordingsDir: string): ManifestEntry[] {
  const path = join(recordingsDir, MANIFEST);
  if (!existsSync(path)) return [];
  const raw = JSON.parse(readFileSync(path, "utf8"));
  return Array.isArray(raw) ? (raw as ManifestEntry[]) : [];
}

// biome-ignore-start lint/style/useNamingConvention: Claude Code's init event keys.
type InitEvent = {
  type?: string;
  subtype?: string;
  claude_code_version?: string;
  session_id?: string;
  apiKeySource?: string;
  cwd?: string;
};
// biome-ignore-end lint/style/useNamingConvention: the init event keys end here.

export type Checked = { ok: true; sessionId: string; version: string } | { ok: false; why: string };

// Events that a session writes once it has started. One of these before the init event means
// the stream was cut or stitched together.
const SESSION_EVENTS = new Set(["assistant", "user", "result", "stream_event"]);

// The init event, found past the state events (such as active_goal) a newer Claude Code writes first.
function findInit(text: string): InitEvent | string {
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    let event: InitEvent;
    try {
      event = JSON.parse(line);
    } catch {
      return "a line before the system init event is not JSON";
    }
    if (event.type === "system" && event.subtype === "init") return event;
    if (SESSION_EVENTS.has(event.type ?? "")) {
      return `a ${event.type} event comes before the system init event`;
    }
  }
  return "it has no system init event";
}

export function readInit(text: string): Checked {
  const found = findInit(text);
  if (typeof found === "string") return { ok: false, why: found };
  const event = found;
  if (!event.claude_code_version || !event.session_id) {
    return { ok: false, why: "the init event has no claude_code_version or session_id" };
  }
  // Claude Code skips a project CLAUDE.md in its own session temp folder (/tmp/claude-<uid>/),
  // so a run made there never saw the project memory the course teaches.
  if (/^\/(private\/)?tmp\/claude-\d+\//.test(event.cwd ?? "")) {
    return { ok: false, why: `it ran in ${event.cwd}, where Claude Code loads no project memory` };
  }
  if (!event.apiKeySource) {
    return { ok: false, why: "the init event has no apiKeySource" };
  }
  return { ok: true, sessionId: event.session_id, version: event.claude_code_version };
}

// True when the file's bytes match the hash save-session listed for it.
export function hashListed(
  recordingsDir: string,
  file: string,
  manifest: ManifestEntry[],
): string | null {
  const entry = manifest.find((listed) => listed.file === file);
  if (!entry) return `${file} is not listed in ${MANIFEST}`;
  const actual = sha256(readFileSync(join(recordingsDir, file)));
  if (actual !== entry.sha256) return `${file} does not match its sha256 in ${MANIFEST}`;
  return null;
}

// Checks one recorded transcript, named relative to finished/recordings/.
export function checkRecording(recordingsDir: string, file: string): Checked {
  const path = join(recordingsDir, file);
  if (!existsSync(path)) return { ok: false, why: `no recording ${file}` };
  const init = readInit(readFileSync(path, "utf8"));
  if (!init.ok) return { ok: false, why: `${file}: ${init.why}` };
  const locked = lockProblem(recordingsDir);
  if (locked) return { ok: false, why: locked };
  const listed = hashListed(recordingsDir, file, readManifest(recordingsDir));
  if (listed) return { ok: false, why: listed };
  return init;
}

function filesUnder(folder: string): string[] {
  const entries = readdirSync(folder, { recursive: true, withFileTypes: true });
  const files = entries.filter((entry) => entry.isFile());
  return files.map((entry) => join(entry.parentPath, entry.name)).sort();
}

// Saves a finished live run folder as a recording: copies .ai-sdlc/runs/<ID>/ into
// finished/recordings/<ID>/ and lists every file's sha256 in manifest.json.
// Returns the files it listed, relative to the recordings folder.
export function saveRun(runDir: string, recordingsDir: string, id: string): string[] {
  const target = join(recordingsDir, id);
  rmSync(target, { recursive: true, force: true });
  cpSync(runDir, target, { recursive: true });
  const kept = readManifest(recordingsDir).filter((entry) => !entry.file.startsWith(`${id}/`));
  const savedAt = new Date().toISOString();
  const added = filesUnder(target).map((path) => {
    const bytes = readFileSync(path);
    const init = path.endsWith(".jsonl") ? readInit(bytes.toString("utf8")) : null;
    const entry: ManifestEntry = { file: relative(recordingsDir, path), sha256: sha256(bytes) };
    if (init?.ok) entry.claudeCodeVersion = init.version;
    return { ...entry, savedAt };
  });
  const manifest = [...kept, ...added];
  writeFileSync(join(recordingsDir, MANIFEST), `${JSON.stringify(manifest, null, 2)}\n`);
  return added.map((entry) => entry.file);
}
