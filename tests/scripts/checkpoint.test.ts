// currentCheckpoint reads the newest checkpoint tag behind HEAD, and refuses a tree with none.
import { afterAll, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { currentCheckpoint } from "../../scripts/checkpoint";

const repo = mkdtempSync(join(tmpdir(), "checkpoint-"));
afterAll(() => rmSync(repo, { recursive: true, force: true }));
const git = (...args: string[]) => Bun.spawnSync(["git", ...args], { cwd: repo });

git("init", "-q");
git("config", "user.email", "test@example.com");
git("config", "user.name", "test");
writeFileSync(join(repo, "a.txt"), "a");
git("add", ".");
git("commit", "-qm", "first");

test("a tree with no checkpoint tag is refused", () => {
  expect(() => currentCheckpoint(repo)).toThrow("git fetch --tags");
});

test("a commit after checkpoint/03-specs is at 03", () => {
  git("tag", "checkpoint/03-specs");
  writeFileSync(join(repo, "b.txt"), "b");
  git("add", ".");
  git("commit", "-qm", "work after the tag");
  expect(currentCheckpoint(repo)).toBe("03");
});
