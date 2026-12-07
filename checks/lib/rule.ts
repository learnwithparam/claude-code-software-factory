// One rule of a checkpoint. `test` gets the folder of the tree under test (this repo or a tag).
// `tryNext` tells a stuck learner what to do: at least three words, never "fix it".
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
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
