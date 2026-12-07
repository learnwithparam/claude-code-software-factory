// The instructions log hook: given what Claude Code sends when a memory file loads, it writes one
// line with the file, its scope, why it loaded and its line count.
import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadedLine } from "../../.claude/hooks/instructions-log";

const HOOK = join(import.meta.dir, "../../.claude/hooks/instructions-log.ts");

test("a project file loaded on a path match is logged relative to the project", () => {
  const project = mkdtempSync(join(tmpdir(), "instructions-"));
  writeFileSync(join(project, "rule.md"), "one\ntwo\nthree");
  const input = {
    file_path: join(project, "rule.md"),
    memory_type: "Project",
    load_reason: "path_glob_match",
  };
  expect(loadedLine(input, project)).toEqual({
    file: "rule.md",
    scope: "Project",
    reason: "path_glob_match",
    lines: 3,
  });
});

test("the hook appends one line to the run folder's instructions.jsonl", () => {
  const project = mkdtempSync(join(tmpdir(), "instructions-"));
  const runDir = mkdtempSync(join(tmpdir(), "instructions-run-"));
  writeFileSync(join(project, "CLAUDE.md"), "# memory\n");
  const input = JSON.stringify({
    file_path: join(project, "CLAUDE.md"),
    memory_type: "Project",
    load_reason: "session_start",
    cwd: project,
  });
  const env = { ...process.env, FACTORY_RUN_DIR: runDir, CLAUDE_PROJECT_DIR: project };
  const result = Bun.spawnSync(["bun", HOOK], { stdin: Buffer.from(input), env });
  expect(result.exitCode).toBe(0);
  const lines = readFileSync(join(runDir, "instructions.jsonl"), "utf8").trim().split("\n");
  expect(lines.map((line) => JSON.parse(line).file)).toEqual(["CLAUDE.md"]);
});
