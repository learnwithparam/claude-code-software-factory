// One rule of a checkpoint. `test` gets the folder of the tree under test (this repo or a tag).
// `tryNext` tells a stuck learner what to do: at least three words, never "fix it".
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type Rule = {
  says: string;
  test: (dir: string) => boolean | Promise<boolean>;
  tryNext: string;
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
