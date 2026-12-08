// A replay never touches your own work folder. It copies the repo into a scratch folder, makes it
// a fresh git repo with one base commit, and applies the recorded changes there, so the real
// verify script runs on real commits.
import { cpSync, existsSync, mkdtempSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, relative } from "node:path";
import { git } from "./git";

const SKIPPED = new Set([
  "node_modules",
  ".git",
  ".worktrees",
  "target",
  "dist",
  "test-results",
  "playwright-report",
]);

export const BASE_TAG = "factory-base";

function keep(root: string, path: string): boolean {
  const name = basename(path);
  if (SKIPPED.has(name) || name.startsWith(".env") || name.endsWith(".sqlite")) return false;
  return relative(root, path) !== join(".ai-sdlc", "runs");
}

// overlay: a folder copied on top, such as finished/factory for `--finished`.
export function makeWorkCopy(root: string, id: string, overlay?: string): string {
  const copy = mkdtempSync(join(tmpdir(), `factory-${id}-`));
  cpSync(root, copy, { recursive: true, filter: (path) => keep(root, path) });
  if (overlay) cpSync(overlay, copy, { recursive: true });
  if (existsSync(join(root, "node_modules"))) {
    symlinkSync(join(root, "node_modules"), join(copy, "node_modules"));
  }
  git(copy, "init", "-q", "-b", "main");
  git(copy, "add", "-A");
  git(copy, "commit", "-q", "--allow-empty", "-m", "The repo before the factory run");
  git(copy, "tag", BASE_TAG);
  // A learner's clone has the checkpoint tags, and some tests check out an older checkpoint.
  // Outside git this does nothing.
  git(copy, "fetch", "-q", "--no-tags", root, "refs/tags/checkpoint/*:refs/tags/checkpoint/*");
  git(copy, "checkout", "-q", "-b", `factory/${id}`);
  return copy;
}
