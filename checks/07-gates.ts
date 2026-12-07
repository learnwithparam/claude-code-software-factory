// Checkpoint 07, Deterministic Verification Gates: a verify script per change type, a test lock,
// import walls checked by Biome, a Stop gate, and ILI-102 fixed under them with a real run saved.
import { join } from "node:path";
import { checkRecording } from "../factory/recordings";
import { has, holdoutPasses, type Rule, read, readJson, run } from "./lib/rule";

const RUN = "gates/ILI-102";
const TYPES = ["security", "bug", "feature", "dependency", "port"];

type Gates = { types?: Record<string, { script?: string; gates?: string[] }> };

function testsPass(dir: string, file: string, least: number): boolean {
  if (!has(dir, file)) return false;
  const result = run(dir, ["bun", "test", `./${file}`]);
  const passed = Number(result.output.match(/(\d+) pass/)?.[1] ?? 0);
  return result.code === 0 && passed >= least && /\b0 fail/.test(result.output);
}

// Claude Code reports each hook it runs when --include-hook-events is on.
const ranStopHook = (stream: string) =>
  stream
    .split("\n")
    .filter(Boolean)
    .some((line) => {
      const event = JSON.parse(line) as { type?: string; subtype?: string; hook_event?: string };
      return (
        event.type === "system" && event.subtype === "hook_response" && event.hook_event === "Stop"
      );
    });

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
    test: (dir) => testsPass(dir, "tests/verify/gates.test.ts", 10),
    tryNext: "Run bun test ./tests/verify/gates.test.ts and read the first failure",
  },
  {
    says: "settings.json runs the Stop gate, and it blocks 3 times, then hands off",
    kind: "behavioral",
    test: (dir) => testsPass(dir, "tests/hooks/stop-gate.test.ts", 5),
    tryNext: "Add .claude/hooks/stop-gate.ts under hooks.Stop in .claude/settings.json",
  },
  {
    says: "ILI-102 is fixed: its hidden tests pass",
    kind: "behavioral",
    test: (dir) => holdoutPasses(dir, "ILI-102"),
    tryNext: "Run the guided prompt for ILI-102, then bash verify/bug.sh ILI-102",
  },
  {
    says: `a real run in finished/recordings/${RUN} ran the Stop gate`,
    kind: "presence",
    test: (dir) => {
      const file = `${RUN}/guided-run.jsonl`;
      if (!checkRecording(join(dir, "finished/recordings"), file).ok) return false;
      return ranStopHook(read(dir, `finished/recordings/${file}`));
    },
    tryNext:
      "Run the guided prompt with --include-hook-events, then save it in finished/recordings",
  },
];

export default rules;
