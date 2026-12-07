// The three files that describe a factory, and the state of one run.
//
// .ai-sdlc/workflows.json  the stages as a state graph: who hands which file to whom,
//                          and where a RED or a "changes" verdict goes back to.
// .ai-sdlc/governance.json risk tiers by path, approvals per tier, paths no agent may touch.
// .ai-sdlc/gates.json      for each change type, the verify script and the gates it runs.
//
// The module checks reuse workflowProblems(), so a learner's file fails for the same reason here
// and there.
import { z } from "zod";

export const NEEDS_HUMAN = "needs_human";
export const HUMAN_GATES = ["plan-approval", "merge-approval"] as const;
export const OUTCOMES = ["done", "red", "changes"] as const;
export const TIERS = ["low", "medium", "high", "protected"] as const;
export const CHANGE_TYPES = ["security", "bug", "feature", "dependency", "port"] as const;

export type Tier = (typeof TIERS)[number];
export type Outcome = (typeof OUTCOMES)[number];
export type HumanGate = (typeof HUMAN_GATES)[number];

const wholeNumber = z.number().int();

// agent: one fresh `claude -p`. verify: the real verify script from gates.json.
// pr: code writes pr-body.md from the run's own files, then the draft PR.
const StageKind = z.enum(["agent", "verify", "pr"]);

export const Stage = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/, "a stage id is lower case words joined by -"),
  kind: StageKind.default("agent"),
  input: z.string().min(1),
  output: z.string().min(1),
  gate: z.enum(HUMAN_GATES).optional(),
  needs: z.array(z.string()).default([]),
  agent: z.string().optional(),
  role: z.enum(["fast", "smart"]).default("smart"),
  maxTurns: wholeNumber.min(1).max(200).default(20),
});
export type Stage = z.infer<typeof Stage>;

export const Edge = z.object({
  from: z.string(),
  on: z.enum(OUTCOMES),
  to: z.string(),
  maxRounds: wholeNumber.min(1).max(10).optional(),
});
export type Edge = z.infer<typeof Edge>;

export const Workflow = z.object({
  stages: z.array(Stage).min(1),
  edges: z.array(Edge),
  terminal: z.literal(NEEDS_HUMAN),
});
export type Workflow = z.infer<typeof Workflow>;

const somePaths = z.array(z.string()).min(1);
const TierRule = z.object({
  tier: z.enum(TIERS),
  paths: somePaths,
});
const BoundaryRule = z.object({ from: z.string(), denyImport: z.string() });

export const Governance = z.object({
  baseBranch: z.string().default("main"),
  defaultTier: z.enum(TIERS).default("low"),
  tiers: z.array(TierRule),
  approvals: z.record(z.enum(TIERS), wholeNumber.min(0)),
  protectedPaths: z.array(z.string()),
  hiddenPaths: z.array(z.string()).min(1),
  secretPaths: z.array(z.string()),
  boundaryRules: z.array(BoundaryRule).default([]),
  maxOpenFactoryPRs: z.number().int().min(1),
  requireFreshBase: z.boolean(),
});
export type Governance = z.infer<typeof Governance>;

const GateSet = z.object({
  script: z.string().min(1),
  gates: somePaths,
});
export const Gates = z.object({ types: z.partialRecord(z.enum(CHANGE_TYPES), GateSet) });
export type Gates = z.infer<typeof Gates>;
export type GateSet = z.infer<typeof GateSet>;

// The verify script and gates for one change type, or undefined when gates.json has none.
export function gateSetFor(gates: Gates, type: string): GateSet | undefined {
  const byType: Record<string, GateSet | undefined> = gates.types;
  return byType[type];
}

// The state of one run, saved to .ai-sdlc/runs/<ID>/state.json after every step.
export const RUN_STATES = [
  "queued",
  "running",
  "needs_human",
  "stale",
  "draft_pr",
  "approved",
] as const;
export type RunStateName = (typeof RUN_STATES)[number];

const StageRecord = z.object({
  stage: z.string(),
  round: z.number().int(),
  outcome: z.string(),
  sessionId: z.string().nullable(),
  at: z.string(),
});

const Approval = z.object({
  gate: z.enum(HUMAN_GATES),
  head: z.string().nullable(),
  at: z.string(),
  // Who approved, from the board's sign-in. The command line leaves it out.
  by: z.string().optional(),
});

export const RunState = z.object({
  id: z.string(),
  state: z.enum(RUN_STATES),
  stage: z.string(),
  reason: z.string(),
  mode: z.enum(["live", "replay"]),
  rounds: z.record(z.string(), wholeNumber),
  history: z.array(StageRecord),
  approvals: z.array(Approval),
  resumeAt: z.string().nullable(),
  question: z.string().nullable(),
  updatedAt: z.string(),
});
export type RunState = z.infer<typeof RunState>;
export type StageRecord = z.infer<typeof StageRecord>;

// Plain words for the first problem zod found.
export function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  const where = issue?.path.join(".") || "the file";
  return `${where}: ${issue?.message ?? "is not valid"}`;
}

const isTarget = (workflow: Workflow, target: string) =>
  target === NEEDS_HUMAN || workflow.stages.some((stage) => stage.id === target);

function edgeProblems(workflow: Workflow): string[] {
  const order = new Map(workflow.stages.map((stage, index) => [stage.id, index]));
  const problems: string[] = [];
  for (const edge of workflow.edges) {
    const name = `edge ${edge.from} --${edge.on}--> ${edge.to}`;
    if (!order.has(edge.from)) problems.push(`${name} starts at a stage that does not exist`);
    if (!isTarget(workflow, edge.to)) problems.push(`${name} ends nowhere: no stage ${edge.to}`);
    const goesBack = (order.get(edge.to) ?? Infinity) <= (order.get(edge.from) ?? -1);
    if (goesBack && edge.maxRounds === undefined) {
      problems.push(`${name} is a loop with no maxRounds, so it could run forever`);
    }
  }
  return problems;
}

function handoffProblems(workflow: Workflow): string[] {
  const problems: string[] = [];
  workflow.stages.forEach((stage, index) => {
    const previous = workflow.stages[index - 1];
    if (previous && stage.input !== previous.output) {
      problems.push(
        `stage ${stage.id} reads ${stage.input}, but ${previous.id} writes ${previous.output}`,
      );
    }
  });
  return problems;
}

const edgeFrom = (workflow: Workflow, stage: string, outcome: Outcome) =>
  workflow.edges.find((edge) => edge.from === stage && edge.on === outcome);

function pathProblems(workflow: Workflow): string[] {
  const problems: string[] = [];
  const last = workflow.stages.at(-1)?.id;
  for (const stage of workflow.stages) {
    if (stage.id !== last && !edgeFrom(workflow, stage.id, "done")) {
      problems.push(`stage ${stage.id} has no done edge, so the run would stop there`);
    }
    if (stage.kind === "verify" && !edgeFrom(workflow, stage.id, "red")) {
      problems.push(`stage ${stage.id} has no red edge, so a RED result would end nowhere`);
    }
  }
  return problems;
}

function idProblems(workflow: Workflow): string[] {
  const seen = new Set<string>();
  const problems: string[] = [];
  for (const stage of workflow.stages) {
    if (seen.has(stage.id)) problems.push(`stage ${stage.id} is listed twice`);
    if (stage.id === NEEDS_HUMAN) problems.push(`${NEEDS_HUMAN} is the end state, not a stage`);
    seen.add(stage.id);
  }
  return problems;
}

// Every reason the graph is unsafe to run, in plain words. Empty means it is fine.
export function workflowProblems(workflow: Workflow): string[] {
  return [
    ...idProblems(workflow),
    ...handoffProblems(workflow),
    ...edgeProblems(workflow),
    ...pathProblems(workflow),
  ];
}

export type Parsed<T> = { ok: true; value: T } | { ok: false; why: string };

function parseWith<T>(schema: z.ZodType<T>, raw: unknown): Parsed<T> {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { ok: false, why: firstIssue(parsed.error) };
  return { ok: true, value: parsed.data };
}

export function parseWorkflow(raw: unknown): Parsed<Workflow> {
  const parsed = parseWith(Workflow, raw);
  if (!parsed.ok) return parsed;
  const problems = workflowProblems(parsed.value);
  if (problems.length > 0) return { ok: false, why: problems[0] };
  return parsed;
}

export const parseGovernance = (raw: unknown) => parseWith(Governance, raw);
export const parseGates = (raw: unknown) => parseWith(Gates, raw);
export const parseRunState = (raw: unknown) => parseWith(RunState, raw);
