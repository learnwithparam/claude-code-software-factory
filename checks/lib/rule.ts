// One rule of a checkpoint. `test` gets the folder of the tree under test (this repo or a tag).
// `tryNext` tells a stuck learner what to do: at least three words, never "fix it".
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ROOT } from "../../scripts/structure";

// behavioral: the rule runs something and checks what it does. presence: it reads files.
export type RuleKind = "behavioral" | "presence";

export type Rule = {
  says: string;
  kind: RuleKind;
  test: (dir: string) => boolean | Promise<boolean>;
  tryNext: string;
  // A planted defect holds only until the lesson that fixes it: "05" means checkpoints before 05.
  holdsUntil?: string;
};

export const has = (dir: string, path: string) => existsSync(join(dir, path));

export const read = (dir: string, path: string) =>
  existsSync(join(dir, path)) ? readFileSync(join(dir, path), "utf8") : "";

export function readJson<T = Record<string, unknown>>(dir: string, path: string): T | null {
  try {
    return JSON.parse(read(dir, path)) as T;
  } catch {
    return null;
  }
}

// Runs a command inside the tree under test and returns its exit code and output.
export function run(dir: string, command: string[], env: Record<string, string> = {}) {
  const result = Bun.spawnSync(command, {
    cwd: dir,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, CI: "1", ...env },
  });
  const output = `${result.stdout.toString()}${result.stderr.toString()}`;
  return { code: result.exitCode ?? 1, output };
}

// Main's holdout runner and main's hidden tests, pointed at the tree under test. A tree cannot
// pass by changing its own copy of the tests or the runner.
export function holdoutPasses(dir: string, id: string): boolean {
  const result = run(ROOT, ["bun", join(ROOT, "scripts", "holdout.ts"), id, "--root", dir]);
  return result.code === 0 && result.output.includes(`HOLDOUT ${id} status=PASS`);
}

// Main's hidden tests fail on the tree under test, and for a named AC, not a crash.
export function holdoutFailsOnAc(dir: string, id: string): boolean {
  const command = ["bun", join(ROOT, "scripts", "holdout.ts"), id, "--verbose", "--root", dir];
  const result = run(ROOT, command);
  const failed = result.output.includes(`HOLDOUT ${id} status=FAIL`);
  return failed && /\(fail\)[^\n]*AC-\d+/.test(result.output);
}

// Test scaffolding that comes from main with the test that needs it.
const SCAFFOLDING: Record<string, string[]> = {
  "factory/tests/run.test.ts": ["factory/tests/fixture.ts"],
  "factory/tests/blocked.test.ts": ["factory/tests/fixture.ts"],
};

// Puts main's copy of each file into the tree and returns how to put the tree's own back.
function lendMainFiles(dir: string, files: string[]): () => void {
  if (dir === ROOT) return () => {};
  const saved = files.map((path) => ({ path, text: has(dir, path) ? read(dir, path) : null }));
  for (const path of files) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), readFileSync(join(ROOT, path)));
  }
  return () => {
    for (const { path, text } of saved) {
      if (text === null) rmSync(join(dir, path), { force: true });
      else writeFileSync(join(dir, path), text);
    }
  };
}

// Runs main's copy of a test file (and its scaffolding) against the tree under test, then puts
// the tree's own files back. A tree cannot pass by weakening its own tests.
// Passes when at least `least` tests pass and none fail.
export function runMainTest(dir: string, file: string, least: number, args: string[] = []) {
  const restore = lendMainFiles(dir, [file, ...(SCAFFOLDING[file] ?? [])]);
  try {
    const result = run(dir, ["bun", "test", `./${file}`, ...args]);
    const passed = Number(result.output.match(/(\d+) pass/)?.[1] ?? 0);
    return result.code === 0 && passed >= least && /\b0 fail/.test(result.output);
  } finally {
    restore();
  }
}
