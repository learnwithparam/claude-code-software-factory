// The folders the agent must never see, read from hiddenPaths in .ai-sdlc/governance.json.
// The hooks name no folder themselves, so a repo that keeps its hidden tests elsewhere only edits
// governance. A governance file with no hiddenPaths list throws, so the hooks fail closed.
import { readFileSync } from "node:fs";
import { join } from "node:path";

// "holdout/**" becomes "holdout": the fixed start of each glob, without its last slash.
export function hiddenFolders(hiddenPaths: unknown): string[] {
  if (!Array.isArray(hiddenPaths)) throw new Error("governance.json has no hiddenPaths list");
  return hiddenPaths
    .map((pattern) => String(pattern).split("*")[0]?.replace(/\/+$/, "") ?? "")
    .filter((folder) => folder.length > 0);
}

export function readHiddenFolders(root: string): string[] {
  const governance = JSON.parse(readFileSync(join(root, ".ai-sdlc", "governance.json"), "utf8"));
  return hiddenFolders(governance.hiddenPaths);
}

const escaped = (folder: string) => folder.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// The first hidden folder named as a whole word in the text, or undefined.
export function namedFolder(folders: string[], text: string): string | undefined {
  return folders.find((folder) => new RegExp(`\\b${escaped(folder)}\\b`).test(text));
}
