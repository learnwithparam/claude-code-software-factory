// Stop gate: Claude Code runs it each time Claude is about to say it is done. It runs the fast
// tests. While they fail, it exits 2 and the reason on stderr goes back to Claude, so Claude keeps
// working. After 3 blocks in a row it stops blocking, writes blocker.md and lets a human look.
// The hidden tests never run here: their names would reach Claude through stderr.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { namedFolder, readHiddenFolders } from "./hidden";

export const MAX_BLOCKS = 3;

type StopInput = { session_id?: string; cwd?: string; stop_hook_active?: boolean };
type GateState = { blocks: number; passedHead: string };

function shell(command: string[], cwd: string) {
  const ran = Bun.spawnSync(command, {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, CI: "1" },
  });
  return { code: ran.exitCode ?? 1, output: `${ran.stdout.toString()}${ran.stderr.toString()}` };
}

function tail(text: string, lines: number): string {
  const all = text.trim().split("\n");
  return all.slice(-lines).join("\n");
}

// A backstop: if a changed config pulls the hidden tests into bun test, their lines stay out.
// With no hiddenPaths to read, it shows no output at all rather than risk a hidden line.
function withoutHidden(project: string, text: string): string {
  let folders: string[];
  try {
    folders = readHiddenFolders(project);
  } catch {
    return "(test output hidden: .ai-sdlc/governance.json has no hiddenPaths list)";
  }
  return text
    .split("\n")
    .filter((line) => !namedFolder(folders, line))
    .join("\n");
}

// One small file per project and session, outside the repo, so git never sees it.
function stateFile(project: string, session: string): string {
  const folder = process.env.STOP_GATE_STATE ?? join(tmpdir(), "ilinear-stop-gate");
  mkdirSync(folder, { recursive: true });
  const key = createHash("sha256").update(project).digest("hex").slice(0, 12);
  return join(folder, `${key}-${session}.json`);
}

function readState(file: string): GateState {
  if (!existsSync(file)) return { blocks: 0, passedHead: "" };
  return JSON.parse(readFileSync(file, "utf8")) as GateState;
}

function writeBlocker(project: string, session: string, output: string): string {
  const ticket = process.env.FACTORY_TICKET ?? `session-${session.slice(0, 8)}`;
  const folder = process.env.FACTORY_RUN_DIR ?? join(project, ".ai-sdlc/runs", ticket);
  mkdirSync(folder, { recursive: true });
  const file = join(folder, "blocker.md");
  const body = [
    `# Blocked: the fast tests still fail after ${MAX_BLOCKS} tries`,
    "",
    "The Stop gate let Claude stop so a human can look.",
    "Read the failure, then fix it or split the ticket.",
    "",
    "```",
    tail(output, 40),
    "```",
    "",
  ].join("\n");
  writeFileSync(file, body);
  return file;
}

export function stopGate(input: StopInput, project: string): { code: number; message: string } {
  const session = input.session_id ?? "no-session";
  const file = stateFile(project, session);
  const state = readState(file);
  // A new turn from the person starts the count again.
  if (!input.stop_hook_active) state.blocks = 0;
  const head = shell(["git", "rev-parse", "HEAD"], project).output.trim();
  const dirty = shell(["git", "status", "--porcelain"], project).output.trim() !== "";
  // Nothing changed since the last green run: no need to run the tests again.
  if (!dirty && head !== "" && head === state.passedHead) return { code: 0, message: "" };
  const tests = shell(["bun", "test"], project);
  if (tests.code === 0) {
    writeFileSync(file, JSON.stringify({ blocks: 0, passedHead: dirty ? "" : head }));
    return { code: 0, message: "" };
  }
  if (state.blocks >= MAX_BLOCKS) {
    const blocker = writeBlocker(project, session, tests.output);
    writeFileSync(file, JSON.stringify({ blocks: 0, passedHead: "" }));
    return { code: 0, message: `Stop gate gave up after ${MAX_BLOCKS} blocks. See ${blocker}.` };
  }
  const blocks = state.blocks + 1;
  writeFileSync(file, JSON.stringify({ blocks, passedHead: "" }));
  const reason = [
    `Stop gate: the fast tests fail (block ${blocks} of ${MAX_BLOCKS}). You are not done.`,
    "Fix the code, not the tests. Then stop again.",
    tail(withoutHidden(project, tests.output), 30),
  ].join("\n");
  return { code: 2, message: reason };
}

if (import.meta.main) {
  const input = JSON.parse((await Bun.stdin.text()) || "{}") as StopInput;
  const project = process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd();
  const result = stopGate(input, project);
  if (result.message) console.error(result.message);
  process.exit(result.code);
}
