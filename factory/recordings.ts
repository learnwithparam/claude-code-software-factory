// Recordings: real `claude -p` runs saved so a replay can run with no model.
//
// A recording counts only when both hold:
// 1. its first line is the stream-json init event Claude Code prints, with claude_code_version,
//    session_id, and apiKeySource "none" (made on a signed-in plan, not an API key);
// 2. its sha256 is listed in finished/recordings/manifest.json, which save-session writes.
// A hand-written file has no manifest entry, and an edited file no longer matches its hash.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const RECORDINGS = "finished/recordings";
export const MANIFEST = "manifest.json";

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
};
// biome-ignore-end lint/style/useNamingConvention: the init event keys end here.

export type Checked = { ok: true; sessionId: string; version: string } | { ok: false; why: string };

export function readInit(text: string): Checked {
  const firstLine = text.split("\n")[0] ?? "";
  let event: InitEvent;
  try {
    event = JSON.parse(firstLine);
  } catch {
    return { ok: false, why: "its first line is not JSON" };
  }
  if (event.type !== "system" || event.subtype !== "init") {
    return { ok: false, why: "its first line is not the system init event" };
  }
  if (!event.claude_code_version || !event.session_id) {
    return { ok: false, why: "the init event has no claude_code_version or session_id" };
  }
  if (event.apiKeySource !== "none") {
    return { ok: false, why: `apiKeySource is ${event.apiKeySource ?? "missing"}, not none` };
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
  const listed = hashListed(recordingsDir, file, readManifest(recordingsDir));
  if (listed) return { ok: false, why: listed };
  return init;
}
