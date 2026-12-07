// bin/factory board: every run on one page, one column per stage, with a panel per run.
// GET /api/runs reads each .ai-sdlc/runs/*/state.json. A signed-in human approves or steers here.
import { randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Context, Hono } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { boardPage } from "./board-page";
import { RUNS } from "./config";
import { readState, runDirOf, steer } from "./run";
import type { HumanGate, RunState } from "./schema";

export const COLUMNS = [
  "Queued",
  "Triage",
  "Plan approval",
  "Building",
  "Verifying",
  "Needs you",
  "PR open",
  "Approved",
] as const;
export type Column = (typeof COLUMNS)[number];

// The files a run panel can show, in tab order. Nothing else in a run folder is served.
export const RUN_FILES = [
  "ticket.md",
  "triage.json",
  "spec.md",
  "change.diff",
  "verify.log",
  "review.md",
  "judge.json",
  "pr-body.md",
  "blocker.md",
  "hints.md",
] as const;

export type Evidence = {
  status: string;
  head: string;
  base: string;
  failed: string;
  gates: string[];
  files: string[];
};

// One claude -p stage as its stream's result line tells it.
export type StageCost = { stage: string; turns: number; seconds: number; spend: number };

export type BoardRun = {
  id: string;
  title: string;
  type: string;
  risk: string;
  column: Column;
  state: string;
  stage: string;
  reason: string;
  question: string | null;
  gate: HumanGate | null;
  round: number;
  spend: number;
  evidence: Evidence | null;
  stages: StageCost[];
  history: RunState["history"];
  approvals: RunState["approvals"];
  updatedAt: string;
};

// The gate a parked run waits at, read from its reason.
export function gateOf(state: RunState): HumanGate | null {
  const match = state.reason.match(/^waiting for (plan-approval|merge-approval)$/);
  return match ? (match[1] as HumanGate) : null;
}

// Which column a run sits in. Stage ids come from each repo's workflows.json, so the column is
// read from the stage's name: anything not yet building is triage, verify and review are checks.
export function columnOf(state: RunState): Column {
  if (state.state === "queued") return "Queued";
  if (gateOf(state) === "plan-approval") return "Plan approval";
  if (state.state === "needs_human" || state.state === "stale") return "Needs you";
  if (state.state === "draft_pr") return "PR open";
  if (state.state === "approved") return "Approved";
  if (/verify|review|check|test/.test(state.stage)) return "Verifying";
  if (/build|fix|code|implement/.test(state.stage)) return "Building";
  return "Triage";
}

// A saved run as the board showed it right after one stage finished. The walkthrough draws each
// step from the run's own history, so no state is typed by hand.
export type Step = { after: string; next?: string; gate?: HumanGate };

export function stateAfter(final: RunState, step: Step): RunState {
  const index = final.history.findIndex((record) => record.stage === step.after);
  if (index < 0) throw new Error(`${final.id} never finished ${step.after}`);
  if (!step.next) return final;
  const history = final.history.slice(0, index + 1);
  const finishedAt = history[index].at;
  const approvals = final.approvals.filter((approval) => approval.at <= finishedAt);
  const base = { ...final, history, approvals, question: null, updatedAt: finishedAt };
  if (step.gate) {
    const reason = `waiting for ${step.gate}`;
    return { ...base, state: "needs_human", stage: step.after, reason, resumeAt: step.next };
  }
  return { ...base, state: "running", stage: step.next, reason: "", resumeAt: null };
}

function readJson(path: string): Record<string, unknown> | null {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
}

// The ticket title from the backlog file's frontmatter.
function titleOf(runsRoot: string, id: string): string {
  const path = join(runsRoot, "backlog", `${id}.md`);
  if (!existsSync(path)) return id;
  const line = readFileSync(path, "utf8").match(/^title:\s*(.+)$/m);
  return line ? line[1].trim() : id;
}

// What the stages cost, added up from the result line each claude -p stream ends with.
export function spendOf(runDir: string): number {
  if (!existsSync(runDir)) return 0;
  let total = 0;
  for (const name of readdirSync(runDir).filter((file) => file.endsWith(".jsonl"))) {
    for (const line of readFileSync(join(runDir, name), "utf8").split("\n")) {
      if (!line.includes('"type":"result"')) continue;
      const cost = (JSON.parse(line) as { total_cost_usd?: number }).total_cost_usd;
      total += typeof cost === "number" ? cost : 0;
    }
  }
  return Math.round(total * 100) / 100;
}

const textOf = (value: unknown) => (typeof value === "string" ? value : "");
const listOf = (value: unknown) => (Array.isArray(value) ? value.map(String) : []);

function evidenceOf(runDir: string): Evidence | null {
  const saved = readJson(join(runDir, "evidence.json"));
  if (!saved || typeof saved.status !== "string" || typeof saved.head !== "string") return null;
  const gates = listOf(saved.gates);
  const files = listOf(saved.files);
  const base = textOf(saved.base);
  const failed = textOf(saved.failed);
  return { status: saved.status, head: saved.head, base, failed, gates, files };
}

type ResultLine = { num_turns?: number; duration_ms?: number; total_cost_usd?: number };

// Turns, minutes and spend per stage, from the last result line in each <stage>.jsonl.
export function stagesOf(runDir: string): StageCost[] {
  if (!existsSync(runDir)) return [];
  const stages: StageCost[] = [];
  for (const name of readdirSync(runDir).filter((file) => file.endsWith(".jsonl"))) {
    const lines = readFileSync(join(runDir, name), "utf8").split("\n");
    const last = lines.findLast((line) => line.includes('"type":"result"'));
    if (!last) continue;
    const result = JSON.parse(last) as ResultLine;
    const seconds = Math.round((result.duration_ms ?? 0) / 1000);
    const spend = Math.round((result.total_cost_usd ?? 0) * 100) / 100;
    stages.push({
      stage: name.replace(/\.jsonl$/, ""),
      turns: result.num_turns ?? 0,
      seconds,
      spend,
    });
  }
  return stages;
}

export function boardRunOf(runsRoot: string, runDir: string, state: RunState): BoardRun {
  const triage = readJson(join(runDir, "triage.json"));
  const rounds = state.history.map((record) => record.round);
  return {
    id: state.id,
    title: titleOf(runsRoot, state.id),
    type: typeof triage?.type === "string" ? triage.type : "",
    risk: typeof triage?.risk === "string" ? triage.risk : "",
    column: columnOf(state),
    state: state.state,
    stage: state.stage,
    reason: state.reason,
    question: state.question,
    gate: gateOf(state),
    round: Math.max(0, ...rounds),
    spend: spendOf(runDir),
    evidence: evidenceOf(runDir),
    stages: stagesOf(runDir),
    history: state.history,
    approvals: state.approvals,
    updatedAt: state.updatedAt,
  };
}

export function listRuns(runsRoot: string): BoardRun[] {
  const folder = join(runsRoot, RUNS);
  if (!existsSync(folder)) return [];
  const runs: BoardRun[] = [];
  for (const id of readdirSync(folder).sort()) {
    const state = readState(join(folder, id));
    if (state) runs.push(boardRunOf(runsRoot, join(folder, id), state));
  }
  return runs;
}

// approve-merge needs the repo's live setup (base, verify script), so bin/factory passes it in.
export type MergeAction = (id: string) => { line: string; code: number };

export type BoardOptions = {
  // The one-time sign-in token. Without one the board is read only.
  token?: string;
  // The name an approval is saved under, such as git user.name.
  approver?: string;
  merge?: MergeAction;
};

const SESSION_COOKIE = "factory_session";

function saveState(runDir: string, state: RunState): void {
  writeFileSync(join(runDir, "state.json"), `${JSON.stringify(state, null, 2)}\n`);
}

// Plan approval: the run waits at the spec, and the next bin/factory run builds.
export function approvePlan(runsRoot: string, id: string, signer: string): string {
  const runDir = runDirOf(runsRoot, id);
  const state = readState(runDir);
  if (!state) return `no run ${id} yet`;
  if (gateOf(state) !== "plan-approval") return `${id} is not waiting for plan approval`;
  const approvedAt = new Date().toISOString();
  state.approvals.push({ gate: "plan-approval", head: null, at: approvedAt, by: signer });
  saveState(runDir, state);
  return `plan approved for ${id}; run bun run factory ${id} to build`;
}

// Puts the signer's name on the merge approval approveMerge just pinned.
function signMerge(runsRoot: string, id: string, signer: string): void {
  const runDir = runDirOf(runsRoot, id);
  const state = readState(runDir);
  const last = state?.approvals.findLast((approval) => approval.gate === "merge-approval");
  if (!state || !last) return;
  last.by = signer;
  saveState(runDir, state);
}

const FONT = join(
  import.meta.dir,
  "../apps/web/node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
);

// Compares the token in constant time, so its value cannot be guessed from response times.
function tokenMatches(expected: string | undefined, given: string | undefined): boolean {
  if (!expected || !given) return false;
  const want = Buffer.from(expected);
  const got = Buffer.from(given);
  return want.length === got.length && timingSafeEqual(want, got);
}

const BAD_LINK = "That sign-in link is not valid. Use the one bin/factory board printed.";

export function createBoard(runsRoot: string, options: BoardOptions = {}): Hono {
  const app = new Hono();
  const sessions = new Set<string>();
  const signedIn = (cookie: string | undefined) => cookie !== undefined && sessions.has(cookie);
  const approver = options.approver ?? "a signed-in human";

  app.get("/api/runs", (context) => context.json(listRuns(runsRoot)));
  app.get("/api/runs/:id", (context) => {
    const runDir = runDirOf(runsRoot, context.req.param("id"));
    const state = readState(runDir);
    if (!state) return context.json({ error: "no such run" }, 404);
    const files = RUN_FILES.filter((name) => existsSync(join(runDir, name)));
    return context.json({ run: boardRunOf(runsRoot, runDir, state), files });
  });
  app.get("/api/runs/:id/files/:name", (context) => {
    const name = context.req.param("name");
    if (!(RUN_FILES as readonly string[]).includes(name)) return context.text("not shown", 404);
    const path = join(runDirOf(runsRoot, context.req.param("id")), name);
    if (!existsSync(path)) return context.text("not written yet", 404);
    return context.text(readFileSync(path, "utf8"));
  });

  app.get("/api/me", (context) => {
    const yes = signedIn(getCookie(context, SESSION_COOKIE));
    return context.json({ signedIn: yes, name: yes ? approver : null });
  });
  app.get("/signin", (context) => {
    if (!tokenMatches(options.token, context.req.query("token"))) {
      return context.text(BAD_LINK, 401);
    }
    const session = randomBytes(24).toString("hex");
    sessions.add(session);
    setCookie(context, SESSION_COOKIE, session, { httpOnly: true, sameSite: "Strict", path: "/" });
    return context.redirect("/");
  });

  // Every action needs the sign-in cookie. The name saved comes from the board, not the request.
  app.use("/api/runs/:id/:action{approve-plan|approve-merge|steer}", async (context, next) => {
    if (!signedIn(getCookie(context, SESSION_COOKIE))) {
      return context.json({ line: "Sign in with the link bin/factory board printed." }, 401);
    }
    await next();
  });
  app.post("/api/runs/:id/approve-plan", (context) =>
    context.json({ line: approvePlan(runsRoot, context.req.param("id"), approver) }),
  );
  app.post("/api/runs/:id/approve-merge", (context) => {
    const id = context.req.param("id");
    if (!options.merge) return context.json({ line: "This board cannot merge." }, 501);
    const end = options.merge(id);
    if (end.code === 0) signMerge(runsRoot, id, approver);
    return context.json({ line: end.line }, end.code === 0 ? 200 : 409);
  });
  app.post("/api/runs/:id/steer", async (context) => {
    const body = (await context.req.json().catch(() => ({}))) as { hint?: unknown };
    const hint = typeof body.hint === "string" ? body.hint.trim() : "";
    if (!hint) return context.json({ line: "Write a hint first." }, 400);
    return context.json({ line: steer(runsRoot, context.req.param("id"), hint) });
  });

  app.get("/font.woff2", (context) => {
    if (!existsSync(FONT)) return context.body(null, 404);
    context.header("Content-Type", "font/woff2");
    return context.body(readFileSync(FONT));
  });
  // The page owns its routes, so a reload or a shared link to a run opens that run.
  const page = (context: Context) => context.html(boardPage(COLUMNS, RUN_FILES));
  app.get("/", page);
  app.get("/inbox", page);
  app.get("/runs/:id", page);
  return app;
}
