// A replay never touches your own work folder. It copies the repo into a scratch folder, makes it
// a fresh git repo with one base commit, and applies the recorded changes there, so the real
// verify script runs on real commits.
import { cpSync, existsSync, mkdtempSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative } from "node:path";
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

// Run folders stay behind: a copy starts with none, so an old run never leaks into a new one.
const RUN_FOLDERS = new Set([join(".ai-sdlc", "runs"), join(".ai-sdlc", "replays")]);

function keep(root: string, path: string, linked: string[]): boolean {
  const name = basename(path);
  // Each workspace has its own node_modules, such as services/api/node_modules with
  // @ilinear/schema in it. The copy links to every one of them instead of copying.
  if (name === "node_modules") linked.push(relative(root, path));
  if (SKIPPED.has(name) || name.startsWith(".env") || name.endsWith(".sqlite")) return false;
  return !RUN_FOLDERS.has(relative(root, path));
}

// overlay: a folder copied on top, such as finished/factory for `--finished`.
export function makeWorkCopy(root: string, id: string, overlay?: string): string {
  const copy = mkdtempSync(join(tmpdir(), `factory-${id}-`));
  const linked: string[] = [];
  cpSync(root, copy, { recursive: true, filter: (path) => keep(root, path, linked) });
  if (overlay) cpSync(overlay, copy, { recursive: true });
  for (const folder of linked) {
    if (existsSync(dirname(join(copy, folder)))) {
      symlinkSync(join(root, folder), join(copy, folder));
    }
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
