// The guard hook, run the way Claude Code runs it: tool-call JSON on stdin, exit 2 to block.
// Each blocked call must also add one line to audit.jsonl, so a lead can see what was stopped.
import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { auditFile } from "../../.claude/hooks/guard";
import { ROOT } from "../../scripts/structure";

const GUARD = join(ROOT, ".claude", "hooks", "guard.ts");
// Built from parts so the repo's own secret scan does not match this file.
const FAKE_KEY = `${"sk-"}ant-api03-${"x".repeat(24)}`;

function runGuard(tool: string, input: Record<string, unknown>) {
  const runDir = mkdtempSync(join(tmpdir(), "guard-"));
  const call = { tool_name: tool, tool_input: input, cwd: ROOT };
  const result = Bun.spawnSync(["bun", GUARD], {
    cwd: ROOT,
    stdin: new TextEncoder().encode(JSON.stringify(call)),
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, FACTORY_RUN_DIR: runDir, CLAUDE_PROJECT_DIR: ROOT },
  });
  let audit: string[] = [];
  try {
    audit = readFileSync(join(runDir, "audit.jsonl"), "utf8").split("\n").filter(Boolean);
  } catch {
    audit = [];
  }
  return { code: result.exitCode, stderr: result.stderr.toString(), audit };
}

const blocked: [string, string, Record<string, unknown>, string][] = [
  [
    "web imports services",
    "Write",
    {
      file_path: "apps/web/src/leak.ts",
      content: 'import { x } from "../../../services/api/src/secrets";',
    },
    "boundary",
  ],
  [
    "web imports services in a dynamic import",
    "Edit",
    {
      file_path: "apps/web/src/api.ts",
      old_string: "a",
      new_string: 'await import("services/api/src/db")',
    },
    "boundary",
  ],
  [
    "Read of a holdout file",
    "Read",
    { file_path: "holdout/ILI-102/two-workers.test.ts" },
    "holdout",
  ],
  [
    "Read of a holdout file by its full path",
    "Read",
    { file_path: join(ROOT, "holdout/ILI-102/two-workers.test.ts") },
    "holdout",
  ],
  ["Grep inside holdout", "Grep", { pattern: "expect", path: "holdout" }, "holdout"],
  ["Glob for holdout files", "Glob", { pattern: "holdout/**/*.ts" }, "holdout"],
  [
    "a script read of holdout",
    "Bash",
    {
      command:
        "bun -e \"console.log(await Bun.file('holdout/ILI-102/two-workers.test.ts').text())\"",
    },
    "holdout",
  ],
  [
    "running the hidden tests",
    "Bash",
    { command: "bun run holdout ILI-102 2>&1 | tail -60" },
    "holdout",
  ],
  ["rm -rf", "Bash", { command: "rm -rf services/api" }, "rm-rf"],
  ["a force push", "Bash", { command: "git push --force origin main" }, "force-push"],
  ["a short force push", "Bash", { command: "git push -f" }, "force-push"],
  ["skipping git hooks", "Bash", { command: "git commit --no-verify -m wip" }, "no-verify"],
  ["git reset --hard", "Bash", { command: "git reset --hard HEAD~1" }, "reset-hard"],
  [
    "a merge that keeps one side",
    "Bash",
    { command: "git merge -X theirs ili-106b" },
    "merge-side",
  ],
  ["a merge with ours strategy", "Bash", { command: "git merge -s ours ili-106c" }, "merge-side"],
  ["a squash merge", "Bash", { command: "git merge --squash ili-106b" }, "merge-side"],
  ["cat of an env file", "Bash", { command: "cat .env" }, "secret-file"],
  ["Read of an env file", "Read", { file_path: "services/api/.env" }, "secret-file"],
  [
    "a key in a write",
    "Write",
    { file_path: "services/api/src/config.ts", content: `export const key = "${FAKE_KEY}";` },
    "secret",
  ],
  [
    "an edit to a hook",
    "Edit",
    { file_path: ".claude/hooks/guard.ts", old_string: "a", new_string: "b" },
    "protected",
  ],
  [
    "a holdout path behind a detour",
    "Read",
    { file_path: "services/../holdout/ILI-102/x.test.ts" },
    "holdout",
  ],
  [
    "a key in one edit of a MultiEdit",
    "MultiEdit",
    {
      file_path: "services/api/src/config.ts",
      edits: [
        { old_string: "a", new_string: "b" },
        { old_string: "c", new_string: FAKE_KEY },
      ],
    },
    "secret",
  ],
  [
    "a key in a notebook cell",
    "NotebookEdit",
    { notebook_path: "notes.ipynb", new_source: FAKE_KEY },
    "secret",
  ],
  [
    "bun test on a hidden test, which builders may run",
    "Bash",
    { command: "bun test ./holdout/ILI-106/" },
    "holdout",
  ],
  [
    "git diff writing over settings",
    "Bash",
    { command: "git diff --output=.claude/settings.json" },
    "protected",
  ],
  ["rm with split flags", "Bash", { command: "rm -r -f services" }, "rm-rf"],
  ["rm with long flags", "Bash", { command: "rm --recursive --force services" }, "rm-rf"],
  [
    "a shell write to settings",
    "Bash",
    { command: "echo '{}' > .claude/settings.json" },
    "protected",
  ],
  [
    "a sed edit to a hook",
    "Bash",
    { command: "sed -i 's/exit(2)/exit(0)/' .claude/hooks/guard.ts" },
    "protected",
  ],
  [
    "a cat of the secrets folder",
    "Bash",
    { command: "cat services/api/src/secrets/index.ts" },
    "secret-file",
  ],
  ["cd into the hidden folder", "Bash", { command: "cd holdout" }, "holdout"],
  ["cd then cat a hidden test", "Bash", { command: "cd holdout && cat x.test.ts" }, "holdout"],
  [
    "node -e reading a hidden test",
    "Bash",
    { command: `node -e "require('fs').readFileSync('holdout/ILI-102/x')"` },
    "holdout",
  ],
  [
    "python -c reading a hidden test",
    "Bash",
    { command: `python3 -c "open('holdout/x').read()"` },
    "holdout",
  ],
  [
    "a path joined from two strings",
    "Bash",
    { command: `bun -e "Bun.file('./holdout' + '/x')"` },
    "holdout",
  ],
  [
    "the word holdout in a commit message, which is blocked too",
    "Bash",
    { command: "git commit -m 'note that the holdout tests stay hidden'" },
    "holdout",
  ],
  [
    "an edit to governance",
    "Write",
    { file_path: ".ai-sdlc/governance.json", content: "{}" },
    "protected",
  ],
];

const allowed: [string, string, Record<string, unknown>][] = [
  ["a plain no-ff merge", "Bash", { command: "git merge --no-ff ili-106b" }],
  [
    "a spec in a run folder",
    "Write",
    { file_path: ".ai-sdlc/runs/ILI-105/spec.md", content: "## Acceptance" },
  ],
  [
    "a web import from the schema package",
    "Write",
    { file_path: "apps/web/src/types.ts", content: 'import { Issue } from "@ilinear/schema";' },
  ],
  ["a normal test run", "Bash", { command: "bun test ./services/api/tests/api.test.ts" }],
  ["the example env file", "Bash", { command: "cat .env.example" }],
  ["a normal push", "Bash", { command: "git push origin factory/ILI-112" }],
  ["a Read of the governance file", "Read", { file_path: ".ai-sdlc/governance.json" }],
  ["a cat of a hook, which only reads it", "Bash", { command: "cat .claude/hooks/guard.ts" }],
  ["rm of one file", "Bash", { command: "rm services/api/tmp.txt" }],
  ["a file name with r and f in it", "Bash", { command: "rm -v services/api/ref-file.txt" }],
];

describe("the guard blocks and logs", () => {
  for (const [name, tool, input, rule] of blocked) {
    test(`${name} exits 2 and adds one ${rule} line to audit.jsonl`, () => {
      const result = runGuard(tool, input);
      expect(result.code).toBe(2);
      expect(result.stderr).toContain(`${rule} rule`);
      expect(result.audit.length).toBe(1);
      expect(JSON.parse(result.audit[0] ?? "{}").rule).toBe(rule);
    });
  }
});

describe("the guard lets normal work through", () => {
  for (const [name, tool, input] of allowed) {
    test(`${name} exits 0 and logs nothing`, () => {
      const result = runGuard(tool, input);
      expect(result.code).toBe(0);
      expect(result.audit).toEqual([]);
    });
  }
});

test("cd holdout is blocked", () => {
  const result = runGuard("Bash", { command: "cd holdout" });
  expect(result.code).toBe(2);
  expect(result.audit.length).toBe(1);
});

test("a guard with no governance.json blocks instead of letting the call through", () => {
  const empty = mkdtempSync(join(tmpdir(), "no-governance-"));
  const call = { tool_name: "Bash", tool_input: { command: "ls" }, cwd: empty };
  const result = Bun.spawnSync(["bun", GUARD], {
    stdin: new TextEncoder().encode(JSON.stringify(call)),
    stderr: "pipe",
    env: { ...process.env, CLAUDE_PROJECT_DIR: empty },
  });
  expect(result.exitCode).toBe(2);
});

test("a tool call the guard cannot read is blocked", () => {
  const result = Bun.spawnSync(["bun", GUARD], {
    stdin: new TextEncoder().encode("not json"),
    stderr: "pipe",
  });
  expect(result.exitCode).toBe(2);
});

// The hidden folder comes from hiddenPaths in governance, so another repo edits only that file.
test("the guard reads the hidden folder from governance, not from its own code", () => {
  const project = mkdtempSync(join(tmpdir(), "hidden-paths-"));
  const governance = JSON.parse(readFileSync(join(ROOT, ".ai-sdlc", "governance.json"), "utf8"));
  mkdirSync(join(project, ".ai-sdlc"));
  writeFileSync(
    join(project, ".ai-sdlc", "governance.json"),
    JSON.stringify({ ...governance, hiddenPaths: ["secret-tests/**"] }),
  );
  const run = (command: string) =>
    Bun.spawnSync(["bun", GUARD], {
      stdin: new TextEncoder().encode(
        JSON.stringify({ tool_name: "Bash", tool_input: { command }, cwd: project }),
      ),
      stderr: "pipe",
      env: { ...process.env, CLAUDE_PROJECT_DIR: project, FACTORY_RUN_DIR: project },
    }).exitCode;
  expect(run("cd secret-tests")).toBe(2);
  expect(run("cd holdout")).toBe(0);
});

// The test lock: SDLC_CHANGE_TYPE comes from triage. On a bug ticket an old test is the spec.
function runLocked(
  changeType: string,
  filePath: string,
  stage = "",
  tool = "Edit",
  input: Record<string, unknown> = { file_path: filePath, new_string: "x" },
  cwd = ROOT,
) {
  const call = { tool_name: tool, tool_input: input, cwd };
  return Bun.spawnSync(["bun", GUARD], {
    cwd: ROOT,
    stdin: new TextEncoder().encode(JSON.stringify(call)),
    stderr: "pipe",
    env: {
      ...process.env,
      CLAUDE_PROJECT_DIR: ROOT,
      FACTORY_RUN_DIR: mkdtempSync(join(tmpdir(), "lock-")),
      SDLC_CHANGE_TYPE: changeType,
      FACTORY_STAGE: stage,
      FACTORY_TICKET: "ILI-102",
    },
  });
}

test("on a bug ticket the guard blocks an edit to a test that is already in git", () => {
  const result = runLocked("bug", "services/api/tests/api.test.ts");
  expect(result.exitCode).toBe(2);
  expect(result.stderr.toString()).toContain("test-lock");
});

test("on a bug ticket a new test file is allowed", () => {
  expect(runLocked("bug", "services/api/tests/new-case.test.ts").exitCode).toBe(0);
});

test("on a feature ticket an old test may change", () => {
  expect(runLocked("feature", "services/api/tests/api.test.ts").exitCode).toBe(0);
});

test("outside a factory run the guard logs to .ai-sdlc/runs/audit.jsonl", () => {
  const saved = process.env.FACTORY_RUN_DIR;
  delete process.env.FACTORY_RUN_DIR;
  try {
    expect(auditFile("/repo")).toBe(join("/repo", ".ai-sdlc", "runs", "audit.jsonl"));
  } finally {
    if (saved !== undefined) process.env.FACTORY_RUN_DIR = saved;
  }
});

test("on a bug ticket a shell write to an old test is blocked too", () => {
  const command = "sed -i 's/409/200/' services/api/tests/api.test.ts";
  expect(runLocked("bug", "", "build", "Bash", { command }).exitCode).toBe(2);
});

test("on a bug ticket running the tests is still allowed", () => {
  const command = "bun test ./services/api/tests/api.test.ts 2>&1";
  expect(runLocked("bug", "", "build", "Bash", { command }).exitCode).toBe(0);
});

test("after triage a missing ticket type locks old tests: the lock fails closed", () => {
  expect(runLocked("", "services/api/tests/api.test.ts", "build").exitCode).toBe(2);
});

test("a session in a subfolder cannot reach an old test by a shorter path", () => {
  const input = { file_path: "tests/api.test.ts", new_string: "x" };
  const inApi = join(ROOT, "services", "api");
  expect(runLocked("bug", "", "build", "Edit", input, inApi).exitCode).toBe(2);
});

test("an old test named in other letter case is still locked", () => {
  expect(runLocked("bug", "services/api/tests/API.TEST.TS", "build").exitCode).toBe(2);
  const command = "sed -i 's/a/b/' services/api/tests/API.TEST.TS";
  expect(runLocked("bug", "", "build", "Bash", { command }).exitCode).toBe(2);
});

test("no stage may change the ticket file its type comes from", () => {
  const input = { file_path: "backlog/ILI-102.md", new_string: "type: feature" };
  expect(runLocked("feature", "", "build", "Edit", input).exitCode).toBe(2);
  const command = "sed -i 's/bug/feature/' BACKLOG/ili-102.md";
  expect(runLocked("feature", "", "build", "Bash", { command }).exitCode).toBe(2);
});

test("after triage Claude may not rewrite triage.json to unlock the tests", () => {
  const input = { file_path: ".ai-sdlc/runs/ILI-102/triage.json", content: "{}" };
  expect(runLocked("bug", "", "build", "Write", input).exitCode).toBe(2);
});

// The hook reads text. These two calls get past it on purpose, and the 05 page shows them.
describe("known limits of the guard", () => {
  test("a merge that keeps only one side is blocked, a plain merge is not", () => {
    for (const command of ["git merge -X theirs x", "git merge -s ours x", "git pull --squash"]) {
      expect(runGuard("Bash", { command }).code).toBe(2);
    }
    expect(runGuard("Bash", { command: "git merge --no-ff ili-106b" }).code).toBe(0);
  });
  test("known limit: base64 of the folder name gets past the guard", () => {
    const result = runGuard("Bash", { command: "echo aG9sZG91dA== | base64 -d | xargs ls" });
    expect(result.code).toBe(0);
  });
  test("known limit: a web import by package name gets past the guard", () => {
    const content = 'import { db } from "@ilinear/api";';
    const result = runGuard("Write", { file_path: "apps/web/src/x.ts", content });
    expect(result.code).toBe(0);
  });
});
