// The checkpoint walk on a toy repo with four tags and toy rules. No real tree is exported.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "../../scripts/structure";

const SCRIPTS = ["structure.ts", "tree-copy.ts", "verify.ts", "test-checkpoints.ts"];
let repo = "";

const shell = (args: string[], cwd = repo) => {
  const result = Bun.spawnSync(args, { cwd, stdout: "pipe", stderr: "pipe" });
  return { code: result.exitCode, output: `${result.stdout}${result.stderr}` };
};
const commit = (name: string, tag?: string) => {
  writeFileSync(join(repo, name), "x\n");
  shell(["git", "add", "-A"]);
  shell(["git", "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", name]);
  if (tag) shell(["git", "tag", tag]);
};
const rule = (says: string, kind: string, body: string) =>
  `{ says: ${JSON.stringify(says)}, kind: "${kind}", test: (dir: string) => ${body}, ` +
  `tryNext: "Read the toy rule first" }`;
const checkFile = (name: string, rules: string[]) =>
  writeFileSync(
    join(repo, "checks", name),
    [
      `import { readFileSync } from "node:fs";`,
      `import { join } from "node:path";`,
      `import { has } from "./lib/rule";`,
      `export default [${rules.join(",")}];`,
      "void readFileSync; void join;",
      "",
    ].join("\n"),
  );

// A fresh toy repo: the walk's own scripts, toy checks, and tags 00 to 03.
function toyRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), "walk-toy-"));
  mkdirSync(join(dir, "scripts"));
  mkdirSync(join(dir, "checks", "lib"), { recursive: true });
  mkdirSync(join(dir, "docs"));
  for (const file of SCRIPTS) cpSync(join(ROOT, "scripts", file), join(dir, "scripts", file));
  cpSync(join(ROOT, "checks/lib/rule.ts"), join(dir, "checks/lib/rule.ts"));
  return dir;
}

beforeAll(() => {
  repo = toyRepo();
  shell(["git", "init", "-q"]);
  checkFile("00-a.ts", [rule("a exists", "behavioral", 'has(dir, "a.txt")')]);
  checkFile("01-b.ts", [
    rule("b reads", "behavioral", 'readFileSync(join(dir, "b.txt"), "utf8").length > 0'),
  ]);
  checkFile("02-c.ts", [
    rule("c exists", "behavioral", 'has(dir, "c.txt")'),
    rule("a still exists", "presence", 'has(dir, "a.txt")'),
  ]);
  checkFile("03-d.ts", [rule("d exists", "presence", 'has(dir, "d.txt")')]);
  commit("a.txt", "checkpoint/00-start");
  commit("b.txt", "checkpoint/01-blueprint");
  commit("c.txt", "checkpoint/02-memory");
  commit("d.txt", "checkpoint/03-specs");
});
afterAll(() => rmSync(repo, { recursive: true, force: true }));

const walk = (...flags: string[]) => shell(["bun", "scripts/test-checkpoints.ts", ...flags]);

test("a rule that passes on the tag before marks the tag NO", () => {
  const result = walk("--write");
  expect(result.code).toBe(1);
  expect(result.output).toMatch(/\| checkpoint\/02-memory \|.*\| NO \|/);
  expect(result.output).toMatch(/\| checkpoint\/01-blueprint \|.*\| yes \|/);
  expect(result.output).toContain("presence, before PASS, at PASS: a still exists");
});

test("a tag whose only new failures are presence rules is NO", () => {
  expect(walk().output).toMatch(/\| checkpoint\/03-specs \|.*\| NO \|/);
});

test("a crash on the tag before is shown as ERROR, not as a plain fail", () => {
  expect(walk().output).toContain("behavioral, before ERROR, at PASS: b reads");
});

test("an edited walk doc fails the walk", () => {
  walk("--write");
  const doc = join(repo, "docs", "checkpoint-walk.md");
  writeFileSync(doc, `${readFileSync(doc, "utf8")}\n| an edited row |\n`);
  expect(walk().output).toContain("docs/checkpoint-walk.md differs from this walk");
});

test("a repo with no checkpoint tags fails the walk", () => {
  const bare = toyRepo();
  shell(["git", "init", "-q"], bare);
  const result = shell(["bun", "scripts/test-checkpoints.ts"], bare);
  rmSync(bare, { recursive: true, force: true });
  expect(result.code).toBe(1);
  expect(result.output).toContain("no checkpoint tags");
});

test("a walk that differs from its page names each changed line", async () => {
  const { differentLines } = await import("../../scripts/test-checkpoints");
  expect(differentLines("a\nb\n", "a\nc\n")).toEqual(["line 2: saved   b", "line 2: walked  c"]);
});
