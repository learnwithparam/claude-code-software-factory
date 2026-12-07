// Checkpoint 01, Factory Blueprint: the factory is written down as files a program can read.
// workflows.json chains six stages by the file each one hands on, names the two human gates,
// and sends a RED or a "changes" back to build a limited number of times.
// governance.json rates paths by risk, so a secret file is high and a web file is not.
// The rules reuse the factory's own parser from main, so a learner's file fails for the same
// reason here and in `bun run factory`.
import { join } from "node:path";
import { ROOT } from "../scripts/structure";
import { type Rule, readJson, run } from "./lib/rule";

type Schema = typeof import("../factory/schema");
type Risk = typeof import("../factory/risk");

const schema = (): Promise<Schema> => import(join(ROOT, "factory/schema.ts"));
const risk = (): Promise<Risk> => import(join(ROOT, "factory/risk.ts"));

const STAGES = ["triage", "spec", "build", "verify", "review", "pr"];

async function workflowOf(dir: string) {
  const { parseWorkflow } = await schema();
  const parsed = parseWorkflow(readJson(dir, ".ai-sdlc/workflows.json"));
  return parsed.ok ? parsed.value : null;
}

async function governanceOf(dir: string) {
  const { parseGovernance } = await schema();
  const parsed = parseGovernance(readJson(dir, ".ai-sdlc/governance.json"));
  return parsed.ok ? parsed.value : null;
}

const rules: Rule[] = [
  {
    says: ".ai-sdlc/workflows.json is a valid state graph (every handoff lines up, loops end)",
    kind: "behavioral",
    test: async (dir) => Boolean(await workflowOf(dir)),
    tryNext: "Run bun run factory ILI-101 and fix the first thing it names",
  },
  {
    says: "the stages are triage, spec, build, verify, review, pr, in that order",
    kind: "presence",
    test: async (dir) => {
      const workflow = await workflowOf(dir);
      return JSON.stringify(workflow?.stages.map((stage) => stage.id)) === JSON.stringify(STAGES);
    },
    tryNext: "Ask Claude to list the stage ids in workflows.json and compare them with the page",
  },
  {
    says: "spec stops for plan-approval and pr stops for merge-approval",
    kind: "presence",
    test: async (dir) => {
      const stages = (await workflowOf(dir))?.stages ?? [];
      const gateOf = (id: string) => stages.find((stage) => stage.id === id)?.gate;
      return gateOf("spec") === "plan-approval" && gateOf("pr") === "merge-approval";
    },
    tryNext: "Ask Claude where a human signs off in workflows.json, then add the missing gate",
  },
  {
    says: ".ai-sdlc/governance.json rates the secrets folder high and the web app lower",
    kind: "behavioral",
    test: async (dir) => {
      const governance = await governanceOf(dir);
      if (!governance) return false;
      const { rateFile } = await risk();
      const secret = rateFile("services/api/src/secrets/index.ts", governance);
      const web = rateFile("apps/web/src/main.tsx", governance);
      return secret === "high" && web !== "high";
    },
    tryNext: "Run bun run risk services/api/src/secrets/index.ts and read the tier it prints",
  },
  {
    says: "governance.json stops apps/web from importing services/",
    kind: "presence",
    test: async (dir) => {
      const rules = (await governanceOf(dir))?.boundaryRules ?? [];
      return rules.some(
        (rule) => rule.from.startsWith("apps/web") && rule.denyImport === "services/",
      );
    },
    tryNext: "Ask Claude to add a boundary rule from apps/web/ that denies services/",
  },
  {
    says: "bun run factory gets past the blueprint and names the next missing stage",
    kind: "behavioral",
    test: (dir) => {
      const factory = run(dir, ["bun", join(ROOT, "bin/factory"), "run", "ILI-101", "--root", dir]);
      return (
        factory.output.includes("stopped at ") && !factory.output.includes("stopped at blueprint")
      );
    },
    tryNext: "Run bun run factory ILI-101 and read which stage it stops at",
  },
];

export default rules;
