// The Stop gate on a scratch repo: failing tests block a stop, three blocks in a row hand the
// ticket to a human with blocker.md, and passing tests let Claude stop.
import { afterEach, beforeEach, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MAX_BLOCKS, stopGate } from "../../.claude/hooks/stop-gate";
import { ROOT } from "../../scripts/structure";

const FAILING =
  'import { expect, test } from "bun:test";\ntest("sum", () => expect(1 + 1).toBe(3));\n';
const PASSING =
  'import { expect, test } from "bun:test";\ntest("sum", () => expect(1 + 1).toBe(2));\n';

let repo = "";
let runDir = "";

function scratchRepo(testFile: string): string {
  const folder = mkdtempSync(join(tmpdir(), "stop-gate-"));
  const git = (...args: string[]) => Bun.spawnSync(["git", ...args], { cwd: folder });
  git("init", "-q");
  writeFileSync(join(folder, "sum.test.ts"), testFile);
  git("add", ".");
  git("-c", "user.email=t@example.com", "-c", "user.name=t", "commit", "-qm", "start");
  return folder;
}

beforeEach(() => {
  process.env.STOP_GATE_STATE = mkdtempSync(join(tmpdir(), "stop-state-"));
  runDir = mkdtempSync(join(tmpdir(), "stop-run-"));
  process.env.FACTORY_RUN_DIR = runDir;
});

afterEach(() => {
  delete process.env.STOP_GATE_STATE;
  delete process.env.FACTORY_RUN_DIR;
});

test("failing tests block the stop and say why", () => {
  repo = scratchRepo(FAILING);
  const result = stopGate({ session_id: "s1", stop_hook_active: false }, repo);
  expect(result.code).toBe(2);
  expect(result.message).toContain(`block 1 of ${MAX_BLOCKS}`);
  expect(result.message).toContain("Fix the code, not the tests");
});

test("after three blocks in a row the gate lets go and writes blocker.md", () => {
  repo = scratchRepo(FAILING);
  const codes = [false, true, true, true].map(
    (active) => stopGate({ session_id: "s2", stop_hook_active: active }, repo).code,
  );
  expect(codes).toEqual([2, 2, 2, 0]);
  const blocker = join(runDir, "blocker.md");
  expect(existsSync(blocker)).toBe(true);
  expect(readFileSync(blocker, "utf8")).toContain("still fail after 3 tries");
});

test("a new turn from the person starts the count again", () => {
  repo = scratchRepo(FAILING);
  stopGate({ session_id: "s3", stop_hook_active: false }, repo);
  stopGate({ session_id: "s3", stop_hook_active: true }, repo);
  const fresh = stopGate({ session_id: "s3", stop_hook_active: false }, repo);
  expect(fresh.message).toContain(`block 1 of ${MAX_BLOCKS}`);
});

test("passing tests let Claude stop", () => {
  repo = scratchRepo(PASSING);
  expect(stopGate({ session_id: "s4", stop_hook_active: false }, repo).code).toBe(0);
});

test("run as Claude Code runs it, the hook exits 2 with the reason on stderr", () => {
  repo = scratchRepo(FAILING);
  const hook = Bun.spawnSync(["bun", join(ROOT, ".claude/hooks/stop-gate.ts")], {
    stdin: new TextEncoder().encode(JSON.stringify({ session_id: "s5", stop_hook_active: false })),
    stderr: "pipe",
    env: { ...process.env, CLAUDE_PROJECT_DIR: repo },
  });
  expect(hook.exitCode).toBe(2);
  expect(hook.stderr.toString()).toContain("the fast tests fail");
});

test("settings.json runs the gate on Stop", () => {
  const settings = JSON.parse(readFileSync(join(ROOT, ".claude/settings.json"), "utf8"));
  const commands = JSON.stringify(settings.hooks?.Stop ?? []);
  expect(commands).toContain(".claude/hooks/stop-gate.ts");
});
