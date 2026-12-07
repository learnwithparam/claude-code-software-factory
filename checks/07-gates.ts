// Checkpoint 07, Deterministic Verification Gates: a verify script per change type, a test lock,
// import walls checked by Biome, a Stop gate, and ILI-102 fixed under them with a real run saved.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { checkRunFolder } from "../factory/check-pr-body";
import { readVerdict } from "../factory/judge";
import { checkRecording, hashListed, readManifest } from "../factory/recordings";
import { has, holdoutPasses, type Rule, read, readJson, runMainTest } from "./lib/rule";
import { events, hookExits } from "./lib/transcript";

const RUN = "gates/ILI-102";
const FACTORY_RUN = "gates/ILI-102-factory";
const UI_RUN = "gates/ILI-115";
const STAGES = ["triage", "spec", "build", "review"];
const TYPES = ["security", "bug", "feature", "dependency", "port"];

type Gates = { types?: Record<string, { script?: string; gates?: string[] }> };

// Claude Code reports each hook it runs when --include-hook-events is on. The gate must have
// blocked at least once (exit 2) and later let the run end (exit 0).
export const stopGateBlockedThenPassed = (stream: string) => {
  const exits = hookExits(events(stream), "Stop");
  const blocked = exits.indexOf(2);
  return blocked >= 0 && exits.slice(blocked + 1).includes(0);
};

// The ILI-115 run's judge.json is a real, hashed fast-model reply, and its score reached the
// PR body under the advisory heading. The judge never changes the run's outcome.
export function uiJudgeRecorded(recordings: string): boolean {
  if (!checkRecording(recordings, `${UI_RUN}/build.jsonl`).ok) return false;
  const judgeFile = `${UI_RUN}/judge.json`;
  if (hashListed(recordings, judgeFile, readManifest(recordings))) return false;
  const saved = readFileSync(join(recordings, judgeFile), "utf8");
  const read = readVerdict(saved);
  const models = Object.keys((JSON.parse(saved) as { modelUsage?: object }).modelUsage ?? {});
  if (!read.ok || !models.some((model) => model.includes("haiku"))) return false;
  const body = readFileSync(join(recordings, UI_RUN, "pr-body.md"), "utf8");
  return body.includes(`## UI judge (advisory)\n\nScore ${read.verdict.score}/10.`);
}

export const rules: Rule[] = [
  {
    says: "gates.json names a verify script for each change type, and each script exists",
    kind: "presence",
    test: (dir) => {
      const types = readJson<Gates>(dir, ".ai-sdlc/gates.json")?.types ?? {};
      return TYPES.every((type) => {
        const script = types[type]?.script ?? "";
        return script.startsWith("verify/") && has(dir, script);
      });
    },
    tryNext: "Ask Claude for .ai-sdlc/gates.json and verify/<type>.sh for all five change types",
  },
  {
    says: "a bug or security fix runs the test lock and the hidden tests",
    kind: "presence",
    test: (dir) => {
      const types = readJson<Gates>(dir, ".ai-sdlc/gates.json")?.types ?? {};
      return ["bug", "security"].every((type) => {
        const gates = types[type]?.gates ?? [];
        return gates.includes("test-lock") && gates.includes("holdout");
      });
    },
    tryNext: 'Add "test-lock" and "holdout" to the bug and security gates in gates.json',
  },
  {
    says: "the gates refuse a changed old test, a lint error and four ways across an import wall",
    kind: "behavioral",
    test: (dir) => runMainTest(dir, "tests/verify/gates.test.ts", 10),
    tryNext: "Run bun test ./tests/verify/gates.test.ts and read the first failure",
  },
  {
    says: "settings.json runs the Stop gate, and it blocks 3 times, then hands off",
    kind: "behavioral",
    test: (dir) => runMainTest(dir, "tests/hooks/stop-gate.test.ts", 5),
    tryNext: "Add .claude/hooks/stop-gate.ts under hooks.Stop in .claude/settings.json",
  },
  {
    says: "ILI-102 is fixed: its hidden tests pass",
    kind: "behavioral",
    test: (dir) => holdoutPasses(dir, "ILI-102"),
    tryNext: "Run the guided prompt for ILI-102, then bash verify/bug.sh ILI-102",
  },
  {
    says: `a real run in finished/recordings/${RUN} was blocked by the Stop gate, then passed it`,
    kind: "behavioral",
    test: (dir) => {
      const file = `${RUN}/guided-run.jsonl`;
      if (!checkRecording(join(dir, "finished/recordings"), file).ok) return false;
      return stopGateBlockedThenPassed(read(dir, `finished/recordings/${file}`));
    },
    tryNext:
      "Run the guided prompt with --include-hook-events until the Stop gate blocks, then save it",
  },
  {
    says: "the saved ILI-102 factory run's PR body passes its check",
    kind: "behavioral",
    test: (dir) => {
      const recordings = join(dir, "finished/recordings");
      const real = STAGES.every(
        (stage) => checkRecording(recordings, `${FACTORY_RUN}/${stage}.jsonl`).ok,
      );
      return real && checkRunFolder(join(recordings, FACTORY_RUN), dir).length === 0;
    },
    tryNext: "Run bun run factory ILI-102, approve the plan, then save the run folder",
  },
  {
    says: "the saved ILI-115 factory run has a real UI judge verdict in its PR body",
    kind: "behavioral",
    test: (dir) => uiJudgeRecorded(join(dir, "finished/recordings")),
    tryNext: "Run bun run factory ILI-115, approve the plan, then save the run folder",
  },
];

export default rules;
