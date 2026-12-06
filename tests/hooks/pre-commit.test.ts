// The git pre-commit hook, run in a real scratch repo: a staged key fails the commit, clean code passes.
import { expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "../../scripts/structure";

// Built from parts so the repo's own secret scan does not match this file.
const FAKE_KEY = `${"sk-"}ant-api03-${"y".repeat(24)}`;

function commitWith(content: string) {
  const repo = mkdtempSync(join(tmpdir(), "precommit-"));
  const git = (...args: string[]) => Bun.spawnSync(["git", ...args], { cwd: repo, stderr: "pipe" });
  git("init", "-q");
  git("config", "core.hooksPath", join(ROOT, "scripts", "git"));
  writeFileSync(join(repo, "config.ts"), content);
  git("add", "config.ts");
  const commit = git(
    "-c",
    "user.email=t@example.com",
    "-c",
    "user.name=t",
    "commit",
    "-qm",
    "add config",
  );
  return { code: commit.exitCode, stderr: commit.stderr.toString() };
}

test("a staged fake key fails the commit and names the file", () => {
  const result = commitWith(`export const key = "${FAKE_KEY}";\n`);
  expect(result.code).toBe(1);
  expect(result.stderr).toContain("config.ts: a staged line holds an Anthropic key");
});

test("a commit with no secret goes through", () => {
  expect(commitWith('export const name = "ilinear";\n').code).toBe(0);
});
