// The scratch copy a replay builds in: workspace packages still resolve, old run folders stay out.
import { afterEach, expect, test } from "bun:test";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { git, gitText } from "../git";
import { makeWorkCopy } from "../workcopy";

const made: string[] = [];
afterEach(() => {
  for (const folder of made.splice(0)) rmSync(folder, { recursive: true, force: true });
});

function repoWith(files: string[]): string {
  const root = mkdtempSync(join(tmpdir(), "workcopy-root-"));
  made.push(root);
  for (const file of files) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), "x\n");
  }
  return root;
}

test("each workspace's own node_modules is linked into the copy", () => {
  const root = repoWith([
    "node_modules/zod/index.js",
    "services/api/node_modules/@ilinear/schema/index.ts",
    "services/api/src/app.ts",
  ]);
  const copy = makeWorkCopy(root, "ILI-1");
  made.push(copy);
  expect(lstatSync(join(copy, "node_modules")).isSymbolicLink()).toBe(true);
  expect(lstatSync(join(copy, "services/api/node_modules")).isSymbolicLink()).toBe(true);
  expect(existsSync(join(copy, "services/api/node_modules/@ilinear/schema/index.ts"))).toBe(true);
});

test("live and replay run folders never reach the copy", () => {
  const root = repoWith([
    ".ai-sdlc/runs/ILI-1/spec.md",
    ".ai-sdlc/replays/ILI-1/spec.md",
    ".ai-sdlc/workflows.json",
  ]);
  const copy = makeWorkCopy(root, "ILI-1");
  made.push(copy);
  expect(existsSync(join(copy, ".ai-sdlc/workflows.json"))).toBe(true);
  expect(existsSync(join(copy, ".ai-sdlc/runs"))).toBe(false);
  expect(existsSync(join(copy, ".ai-sdlc/replays"))).toBe(false);
});

test("the copy keeps recordings folders and the checkpoint tags, like a learner's clone", () => {
  const root = repoWith(["finished/recordings/ILI-1/run.jsonl", "docs/recordings/01.gif"]);
  git(root, "init", "-q", "-b", "main");
  git(root, "add", "-A");
  git(root, "commit", "-qm", "start");
  git(root, "tag", "checkpoint/00-start");
  const copy = makeWorkCopy(root, "ILI-1");
  made.push(copy);
  expect(existsSync(join(copy, "finished/recordings/ILI-1/run.jsonl"))).toBe(true);
  expect(existsSync(join(copy, "docs/recordings/01.gif"))).toBe(true);
  expect(gitText(copy, "tag", "--list", "checkpoint/*")).toBe("checkpoint/00-start");
});
