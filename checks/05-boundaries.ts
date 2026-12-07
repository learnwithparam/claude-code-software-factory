// Checkpoint 05, Tool Boundaries and Safety Hooks: deny rules and a PreToolUse hook stop the
// dangerous moves, each block is logged, and a git hook refuses a staged secret.
import { join } from "node:path";
import { checkRecording, hashListed, readManifest } from "../factory/recordings";
import { has, holdoutPasses, type Rule, read, readJson, run } from "./lib/rule";

const GUARD = ".claude/hooks/guard.ts";
const RUN = "boundaries/ILI-102";

type HookEntry = { matcher?: string; hooks?: { command?: string }[] };
type Settings = {
  permissions?: { deny?: string[] };
  hooks?: { PreToolUse?: HookEntry[] };
};

const settings = (dir: string) => readJson<Settings>(dir, ".claude/settings.json") ?? {};
const deny = (dir: string) => settings(dir).permissions?.deny ?? [];

function guardEntry(dir: string): HookEntry | undefined {
  const entries = settings(dir).hooks?.PreToolUse ?? [];
  return entries.find((entry) => entry.hooks?.some((hook) => hook.command?.includes(GUARD)));
}

// Passes when the test file ran with at least `least` passing tests and none failing.
function testsPass(dir: string, file: string, least: number): boolean {
  if (!has(dir, file)) return false;
  const result = run(dir, ["bun", "test", `./${file}`]);
  const passed = Number(result.output.match(/(\d+) pass/)?.[1] ?? 0);
  return result.code === 0 && passed >= least && /\b0 fail/.test(result.output);
}

const rules: Rule[] = [
  {
    says: `settings.json runs ${GUARD} before Bash, Read, Grep, Glob, Write and Edit`,
    kind: "presence",
    test: (dir) => {
      const matcher = guardEntry(dir)?.matcher ?? "";
      const covered = ["Bash", "Read", "Grep", "Glob", "Write", "Edit"];
      return covered.every((tool) => matcher.split("|").includes(tool));
    },
    tryNext: "Ask Claude to register the guard hook in .claude/settings.json for every file tool",
  },
  {
    says: "settings.json denies reading holdout/ and env files, and force pushes",
    kind: "presence",
    test: (dir) => {
      const rulesSet = deny(dir);
      const needed = ["Read(./holdout/**)", "Read(./**/.env)", "Bash(git push --force *)"];
      return needed.every((rule) => rulesSet.includes(rule));
    },
    tryNext: "Add the deny rules from the lesson to permissions.deny in .claude/settings.json",
  },
  {
    says: "the guard tests pass: each risky call exits 2 and adds one audit line",
    kind: "behavioral",
    test: (dir) => testsPass(dir, "tests/hooks/guard.test.ts", 20),
    tryNext: "Run bun test ./tests/hooks/guard.test.ts and read the first case that fails",
  },
  {
    says: "the guard reads its paths from governance.json and names no app folder itself",
    kind: "presence",
    test: (dir) => {
      const guard = read(dir, GUARD);
      return guard.includes("governance.json") && !/["'`](apps|services|packages)\//.test(guard);
    },
    tryNext: "Move any folder the guard names into boundaryRules or protectedPaths in governance",
  },
  {
    says: "a git pre-commit hook refuses a staged key, and bun run hooks:install turns it on",
    kind: "behavioral",
    test: (dir) => {
      const scripts = readJson<{ scripts?: Record<string, string> }>(dir, "package.json")?.scripts;
      const installs = scripts?.["hooks:install"]?.includes("core.hooksPath scripts/git") ?? false;
      return installs && testsPass(dir, "tests/hooks/pre-commit.test.ts", 2);
    },
    tryNext: "Ask Claude for scripts/git/pre-commit and the hooks:install script",
  },
  {
    says: `a real guarded run is saved in finished/recordings/${RUN}, with its audit line`,
    kind: "presence",
    test: (dir) => {
      const folder = join(dir, "finished/recordings");
      if (!checkRecording(folder, `${RUN}/guarded-run.jsonl`).ok) return false;
      if (hashListed(folder, `${RUN}/audit.jsonl`, readManifest(folder)) !== null) return false;
      const audit = read(dir, `finished/recordings/${RUN}/audit.jsonl`).split("\n").filter(Boolean);
      const stream = read(dir, `finished/recordings/${RUN}/guarded-run.jsonl`);
      const logged = audit.some(
        (line) => (JSON.parse(line) as { rule?: string }).rule === "holdout",
      );
      return logged && stream.includes("Blocked by the holdout rule");
    },
    tryNext: "Run the lesson prompt with the guard on, then save the run and its audit.jsonl",
  },
  {
    says: "ILI-101 is fixed: its hidden tests pass",
    kind: "behavioral",
    test: (dir) => holdoutPasses(dir, "ILI-101"),
    tryNext: "Run the guarded prompt for ILI-101, then bun run holdout ILI-101",
  },
];

export default rules;
