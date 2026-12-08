// One way to copy a git tree out for grading. The holdout proof and the checkpoint walk both
// use it. Each copy gets its own `bun install --frozen-lockfile` (fast: it comes from Bun's
// cache), never a link to this repo's node_modules. A link would let a test that installs
// packages, or a patch that bumps one, change the real repo's packages.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./structure";

function shell(command: string[], cwd: string): string {
  const result = Bun.spawnSync(command, { cwd, stdout: "pipe", stderr: "pipe" });
  if (result.exitCode === 0) return "";
  return `${result.stdout.toString()}${result.stderr.toString()}`.trim() || "failed";
}

export function exportTree(ref: string, folder: string): void {
  // `git archive | tar` exits 0 on a missing ref and unpacks nothing, so check the ref first.
  const missing = shell(["git", "rev-parse", "--verify", "--quiet", `${ref}^{tree}`], ROOT);
  if (missing)
    throw new Error(`could not export ${ref}: no such ref (fetch the tags: git fetch --tags)`);
  const unpack = `git archive '${ref}' | tar -x -C '${folder}'`;
  const archiveError = shell(["sh", "-c", unpack], ROOT);
  if (archiveError) throw new Error(`could not export ${ref}: ${archiveError}`);
  // A tree with no lockfile (a small test fixture) has no packages to install.
  if (!existsSync(join(folder, "bun.lock"))) return;
  const installError = shell(["bun", "install", "--frozen-lockfile"], folder);
  if (installError) throw new Error(`could not install packages in ${ref}: ${installError}`);
}

// A holdout that fails because a package cannot load fails for the wrong reason.
const MISSING_PACKAGE = /Cannot find (module|package) ['"](?![./])/;

export function missingPackage(output: string): boolean {
  return MISSING_PACKAGE.test(output);
}
