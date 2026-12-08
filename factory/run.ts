// The factory runner: one ticket through the state graph in .ai-sdlc/workflows.json.
//
// Stages come only from workflows.json. Each agent stage is one fresh `claude -p` (or a replay
// of one) that reads the previous stage's output and the ticket, and writes its own output under
// .ai-sdlc/runs/<ID>/. A RED verify or a "changes" review follows its edge back, and each loop is
// counted: past maxRounds the run writes blocker.md and parks in needs_human.
// Nothing loops forever.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { type Factory, isMissing, loadFactory, RUNS } from "./config";
import { CHANGE_DIFF, roundFile, type StageExecutor, type StageRequest } from "./executors";
import { git, headSha, runCommand, upToDate } from "./git";
import { judgeSection, webDiff } from "./judge";
import { composeBody, prBodyProblems } from "./pr-body";
import {
  type HumanGate,
  NEEDS_HUMAN,
  type Outcome,
  parseRunState,
  type RunState,
  type Stage,
} from "./schema";
import { checkSpec } from "./spec";
import { type Evidence, runVerify, VERIFY_LOG } from "./verify";

export type RunOptions = {
  id: string;
  configRoot: string;
  runsRoot: string;
  workDir: string;
  base: string;
  mode: "live" | "replay";
  executor: StageExecutor;
  approve?: HumanGate[];
  openPr?: boolean;
  fresh?: boolean;
  // Where run folders go under runsRoot. A replay passes REPLAYS.
  runsFolder?: string;
  // Stop once this stage is done, as bin/factory triage does. A later run picks up from there.
  stopAfter?: string;
  log?: (line: string) => void;
  // The advisory UI judge: gets the spec and the web diff, gives back the saved judge output.
  // Live runs call claude -p; a replay reads the recorded judge.json. Unset means no judge.
  judge?: (spec: string, shown: string) => string | null;
};

export type RunEnd = { line: string; state: RunState | null; code: number };

type Run = {
  options: RunOptions;
  factory: Factory;
  runDir: string;
  state: RunState;
  log: (line: string) => void;
};

type Step = { outcome: Outcome } | { park: Park };
type Park = { failure: string; question: string; resumeAt: string };

export const runDirOf = (runsRoot: string, id: string, folder = RUNS) => join(runsRoot, folder, id);
const now = () => new Date().toISOString();

function saveState(run: Run): void {
  run.state.updatedAt = now();
  writeFileSync(join(run.runDir, "state.json"), `${JSON.stringify(run.state, null, 2)}\n`);
}

export function readState(runDir: string): RunState | null {
  const path = join(runDir, "state.json");
  if (!existsSync(path)) return null;
  const parsed = parseRunState(JSON.parse(readFileSync(path, "utf8")));
  return parsed.ok ? parsed.value : null;
}

function freshState(id: string, first: string, mode: RunState["mode"]): RunState {
  return {
    id,
    state: "queued",
    stage: first,
    reason: "",
    mode,
    rounds: {},
    history: [],
    approvals: [],
    resumeAt: first,
    question: null,
    updatedAt: now(),
  };
}

function startFresh(options: RunOptions, factory: Factory, runDir: string): RunState {
  rmSync(runDir, { recursive: true, force: true });
  mkdirSync(runDir, { recursive: true });
  writeFileSync(join(runDir, "ticket.md"), factory.ticket.text);
  // The hooks append to audit.jsonl. It exists from the start:
  // an empty one means nothing was blocked.
  writeFileSync(join(runDir, "audit.jsonl"), "");
  return freshState(options.id, factory.workflow.stages[0].id, options.mode);
}

const relativeToRuns = (run: Run, file: string) => relative(run.options.runsRoot, file);
const findStage = (run: Run, id: string) =>
  run.factory.workflow.stages.find((stage) => stage.id === id);

function writeBlocker(run: Run, stageId: string, park: Park): string {
  const tried = run.state.history.map(
    (record) => `- ${record.stage}, round ${record.round}: ${record.outcome}`,
  );
  const file = join(run.runDir, "blocker.md");
  const text = [
    `# ${run.options.id} needs a human at ${stageId}`,
    "",
    "## What was tried",
    "",
    ...(tried.length > 0 ? tried : ["- nothing ran yet"]),
    "",
    "## What failed",
    "",
    park.failure,
    "",
    "## One question for you",
    "",
    park.question,
    "",
    `Answer with \`bun bin/factory steer ${run.options.id} "<your hint>"\`, then run it again.`,
    "",
  ].join("\n");
  writeFileSync(file, text);
  return file;
}

function parkRun(run: Run, stageId: string, park: Park): RunEnd {
  run.state.state = "needs_human";
  run.state.stage = stageId;
  run.state.reason = park.failure;
  run.state.question = park.question;
  run.state.resumeAt = park.resumeAt;
  const blocker = writeBlocker(run, stageId, park);
  saveState(run);
  const where = relativeToRuns(run, blocker);
  const line = `stopped at ${stageId}: needs_human (${park.failure}), see ${where}`;
  return { line, state: run.state, code: 1 };
}

function pauseAtGate(run: Run, stageId: string, gate: HumanGate, resumeAt: string): RunEnd {
  run.state.state = "needs_human";
  run.state.stage = stageId;
  run.state.reason = `waiting for ${gate}`;
  run.state.question = null;
  run.state.resumeAt = resumeAt;
  saveState(run);
  const flag = gate === "plan-approval" ? "plan" : "merge";
  const line = `stopped at ${stageId}: waiting for ${gate} (run again with --approve ${flag})`;
  return { line, state: run.state, code: 1 };
}

const approved = (run: Run, gate: HumanGate) =>
  run.state.approvals.some((approval) => approval.gate === gate);

function readHints(runDir: string): string {
  const path = join(runDir, "hints.md");
  return existsSync(path) ? readFileSync(path, "utf8").trim() : "";
}

// After a RED or a "changes", the stage that sent the run back explains why in its output.
function feedbackFile(run: Run): string | null {
  const last = run.state.history.at(-1);
  if (!last || !["red", "changes"].includes(last.outcome)) return null;
  const stage = findStage(run, last.stage);
  const path = stage ? join(run.runDir, stage.output) : "";
  return path && existsSync(path) ? path : null;
}

// A review must end with a verdict. Fail closed: only VERDICT: clean, and no blocking or changes
// anywhere, counts as done. Other stages are done unless they ask for changes.
export function outcomeOf(outputFile: string, needsVerdict = false): Outcome {
  const text = readFileSync(outputFile, "utf8");
  const asksChanges = /^\W*verdict:\W*(changes|blocking)\b/im.test(text);
  if (needsVerdict) {
    const clean = /^\W*verdict:\W*clean\b/im.test(text);
    return clean && !asksChanges ? "done" : "changes";
  }
  try {
    const value = JSON.parse(text) as { verdict?: string; outcome?: string };
    return value.verdict === "changes" || value.outcome === "changes" ? "changes" : "done";
  } catch {
    return asksChanges ? "changes" : "done";
  }
}

function keepRoundCopy(run: Run, stage: Stage, round: number): void {
  const copy = join(run.runDir, `round${round}`, stage.output);
  mkdirSync(dirname(copy), { recursive: true });
  copyFileSync(join(run.runDir, stage.output), copy);
}

function sessionReused(run: Run, sessionId: string | null): string | null {
  if (!sessionId) return "the stage reported no session id";
  const earlier = run.state.history.find((record) => record.sessionId === sessionId);
  if (!earlier) return null;
  const rule = "each stage must be a fresh claude -p";
  return `session ${sessionId} was already used by ${earlier.stage}: ${rule}`;
}

function stageRequest(run: Run, stage: Stage, round: number): StageRequest {
  return {
    stage,
    round,
    ticketId: run.options.id,
    changeType: run.factory.ticket.type,
    runDir: run.runDir,
    workDir: run.options.workDir,
    configRoot: run.options.configRoot,
    inputFile: join(run.runDir, stage.input),
    outputFile: join(run.runDir, stage.output),
    feedbackFile: feedbackFile(run),
    hints: readHints(run.runDir),
    transcriptFile: join(run.runDir, roundFile(`${stage.id}.jsonl`, round)),
  };
}

const parkHere = (stage: Stage, failure: string, question: string): Step => ({
  park: { failure, question, resumeAt: stage.id },
});

// Right after the spec stage writes spec.md, a weak spec parks the run before any code is written.
function specProblems(run: Run, stage: Stage, outputFile: string): string | null {
  if (stage.output !== "spec.md") return null;
  const problems = checkSpec(readFileSync(outputFile, "utf8"), run.factory.ticket.acs);
  return problems.length > 0 ? `spec check: ${problems.join("; ")}` : null;
}

async function runAgentStage(
  run: Run,
  stage: Stage,
  round: number,
): Promise<Step & { sessionId?: string | null }> {
  const request = stageRequest(run, stage, round);
  if (!existsSync(request.inputFile)) {
    return parkHere(stage, `no ${stage.input} to read`, `Which stage should write ${stage.input}?`);
  }
  const result = await run.options.executor(request);
  if (result.problem) {
    return parkHere(stage, result.problem, `How should ${stage.id} run on this machine?`);
  }
  const reused = sessionReused(run, result.sessionId);
  if (reused) return parkHere(stage, reused, "Why did two stages share one Claude session?");
  if (!existsSync(request.outputFile)) {
    const failure = `${stage.id} finished but wrote no ${stage.output}`;
    return parkHere(stage, failure, `What should ${stage.id} put in ${stage.output}?`);
  }
  keepRoundCopy(run, stage, round);
  const weak = specProblems(run, stage, request.outputFile);
  if (weak) {
    const question = /^spec check: AC-/.test(weak)
      ? "Which test proves each acceptance line?"
      : "What should the spec change so check-spec passes?";
    return { ...parkHere(stage, weak, question), sessionId: result.sessionId };
  }
  const needsVerdict = stage.agent === "reviewer";
  return { outcome: outcomeOf(request.outputFile, needsVerdict), sessionId: result.sessionId };
}

function writeJson(path: string, value: unknown): void {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

function verifyNow(run: Run): Evidence | string {
  const gates = run.factory.gates;
  if (!gates) return "no .ai-sdlc/gates.json";
  return runVerify({
    workDir: run.options.workDir,
    ticket: run.factory.ticket,
    gates,
    base: run.options.base,
    logFile: join(run.runDir, VERIFY_LOG),
  });
}

function runVerifyStage(run: Run, stage: Stage, round: number): Step {
  const evidence = verifyNow(run);
  if (typeof evidence === "string") return parkHere(stage, evidence, "Which gates should run?");
  writeJson(join(run.runDir, stage.output), evidence);
  const diff = git(run.options.workDir, "diff", run.options.base, "HEAD").output;
  writeFileSync(join(run.runDir, CHANGE_DIFF), diff);
  keepRoundCopy(run, stage, round);
  copyFileSync(join(run.runDir, VERIFY_LOG), join(run.runDir, `round${round}`, VERIFY_LOG));
  run.log(`  ${evidence.line || `verify ${evidence.status}`}`);
  return { outcome: evidence.status === "GREEN" ? "done" : "red" };
}

function readEvidence(run: Run): Evidence | null {
  const verify = run.factory.workflow.stages.find((stage) => stage.kind === "verify");
  const path = verify ? join(run.runDir, verify.output) : "";
  if (!path || !existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8")) as Evidence;
}

function openDraftPr(run: Run, bodyFile: string): string | null {
  const title = `${run.options.id}: ${run.factory.ticket.title}`;
  const command = ["gh", "pr", "create", "--draft", "--label", "factory"];
  command.push("--title", title, "--body-file", bodyFile);
  if (!run.options.openPr) {
    const quoted = command.map((part) => (part.includes(" ") ? JSON.stringify(part) : part));
    writeFileSync(join(run.runDir, "pr-command.txt"), `${quoted.join(" ")}\n`);
    run.log("  draft PR not opened (add --open-pr); the command is in pr-command.txt");
    return null;
  }
  const opened = runCommand(command, run.options.workDir);
  if (opened.code !== 0) return `gh pr create failed: ${opened.output.trim()}`;
  run.log(`  draft PR: ${opened.output.trim()}`);
  return null;
}

// When the change touches apps/web, the judge scores it and the body gets its advice.
// It writes judge.json and never changes the run's outcome.
function judgeUi(run: Run): string {
  const diffFile = join(run.runDir, CHANGE_DIFF);
  const specFile = join(run.runDir, "spec.md");
  if (!run.options.judge || !existsSync(diffFile) || !existsSync(specFile)) return "";
  const shown = webDiff(readFileSync(diffFile, "utf8"));
  if (shown === "") return "";
  const saved = run.options.judge(readFileSync(specFile, "utf8"), shown);
  if (saved === null) return "";
  writeFileSync(join(run.runDir, "judge.json"), saved);
  run.log("  ui judge: advice written to judge.json");
  return `\n${judgeSection(saved)}`;
}

function runPrStage(run: Run, stage: Stage): Step {
  const evidence = readEvidence(run);
  if (!evidence)
    return parkHere(stage, "no evidence.json from a verify stage", "Where is the evidence?");
  const specPath = join(run.runDir, "spec.md");
  const ticket = run.factory.ticket;
  const body = composeBody({
    id: run.options.id,
    title: ticket.title,
    acs: ticket.acs,
    spec: existsSync(specPath) ? readFileSync(specPath, "utf8") : "",
    ticket: ticket.text,
    evidence,
    governance: run.factory.governance,
  });
  const bodyFile = join(run.runDir, stage.output);
  writeFileSync(bodyFile, body + judgeUi(run));
  const check = { acs: ticket.acs, evidence, governance: run.factory.governance };
  const problems = prBodyProblems(body, check);
  if (problems.length > 0) {
    return parkHere(stage, `pr-body check: ${problems[0]}`, "Which test proves this line?");
  }
  const failed = openDraftPr(run, bodyFile);
  if (failed) return parkHere(stage, failed, "Can gh reach GitHub from here?");
  return { outcome: "done" };
}

// The stage right after plan approval writes the code. With requireFreshBase it never starts
// on a base that moved since the branch was made.
// A stale base means a rebase now, not a conflict later.
function staleBaseAtBuild(run: Run, stage: Stage): Step | null {
  const stages = run.factory.workflow.stages;
  const before = stages[stages.findIndex((each) => each.id === stage.id) - 1];
  if (before?.gate !== "plan-approval" || !run.factory.governance.requireFreshBase) return null;
  if (upToDate(run.options.workDir, run.options.base)) return null;
  const failure = `base is stale: ${run.options.base} moved, run git pull --rebase`;
  return parkHere(stage, failure, "Rebase onto the new base, then resume?");
}

async function runOneStage(
  run: Run,
  stage: Stage,
  round: number,
): Promise<Step & { sessionId?: string | null }> {
  const stale = staleBaseAtBuild(run, stage);
  if (stale) return stale;
  if (stage.kind === "verify") return runVerifyStage(run, stage, round);
  if (stage.kind === "pr") return runPrStage(run, stage);
  return runAgentStage(run, stage, round);
}

function describeFailure(run: Run, stage: Stage, outcome: Outcome): string {
  const path = join(run.runDir, stage.output);
  if (!existsSync(path)) return `${stage.id} ended ${outcome}`;
  const text = readFileSync(path, "utf8");
  if (stage.kind === "verify") {
    const evidence = JSON.parse(text) as Evidence;
    const gate = evidence.failed || "unknown";
    return `verify RED: gate ${gate} failed (${evidence.line || "no line"})`;
  }
  const lines = text.split("\n");
  const first = lines.find((line) => line.trim() && !line.startsWith("#"));
  return `${stage.id} asked for changes: ${(first ?? "").trim().slice(0, 200)}`;
}

type Next = { to: string } | { park: Park };

function nextStage(run: Run, stage: Stage, outcome: Outcome): Next {
  const edge = run.factory.workflow.edges.find(
    (candidate) => candidate.from === stage.id && candidate.on === outcome,
  );
  const failure = describeFailure(run, stage, outcome);
  if (!edge || edge.to === NEEDS_HUMAN) {
    const question = `${stage.id} ended ${outcome}. What should happen next?`;
    return { park: { failure, question, resumeAt: stage.id } };
  }
  const ran = run.state.rounds[edge.to] ?? 0;
  if (edge.maxRounds !== undefined && ran >= edge.maxRounds) {
    const question =
      `${stage.id} stayed ${outcome} after ${ran} rounds of ${edge.to}. ` +
      `What should ${edge.to} do differently next time?`;
    return { park: { failure, question, resumeAt: edge.to } };
  }
  return { to: edge.to };
}

function doneEdge(run: Run, stage: Stage): string {
  const edge = run.factory.workflow.edges.find(
    (candidate) => candidate.from === stage.id && candidate.on === "done",
  );
  return edge?.to ?? stage.id;
}

function finishPr(run: Run, stage: Stage): RunEnd {
  run.state.state = "draft_pr";
  run.state.stage = stage.id;
  run.state.reason = stage.gate ? `waiting for ${stage.gate}` : "draft PR ready";
  run.state.resumeAt = null;
  saveState(run);
  const line = `factory: ${run.options.id} reached draft_pr (${relativeToRuns(run, run.runDir)})`;
  return { line, state: run.state, code: 0 };
}

// One step of the graph: run the stage, record it, decide where to go.
async function step(run: Run, stage: Stage): Promise<RunEnd | string> {
  const round = (run.state.rounds[stage.id] ?? 0) + 1;
  run.state.rounds[stage.id] = round;
  run.state.state = "running";
  run.state.stage = stage.id;
  saveState(run);
  const result = await runOneStage(run, stage, round);
  const outcome = "outcome" in result ? result.outcome : "parked";
  const sessionId = result.sessionId ?? null;
  run.state.history.push({ stage: stage.id, round, outcome, sessionId, at: now() });
  run.log(`${stage.id.padEnd(10)} round ${round}  ${outcome}`);
  if ("park" in result) return parkRun(run, stage.id, result.park);
  if (stage.kind === "pr") return finishPr(run, stage);
  if (outcome === "done" && stage.gate && !approved(run, stage.gate)) {
    return pauseAtGate(run, stage.id, stage.gate, doneEdge(run, stage));
  }
  const next = nextStage(run, stage, result.outcome);
  if ("park" in next) return parkRun(run, stage.id, next.park);
  return next.to;
}

function approveGiven(run: Run): void {
  const head = headSha(run.options.workDir) || null;
  for (const gate of run.options.approve ?? []) {
    if (gate === "merge-approval" || approved(run, gate)) continue;
    run.state.approvals.push({ gate, head, at: now() });
    run.log(`${gate}: approved`);
  }
}

// A parked run resumes where it stopped. A run parked by a loop gets its rounds back, so a human's
// hint (bin/factory steer) gets a full try.
function resume(run: Run): RunEnd | null {
  const waiting = run.state.reason.match(/^waiting for (plan-approval|merge-approval)$/);
  if (waiting && !approved(run, waiting[1] as HumanGate)) {
    return pauseAtGate(run, run.state.stage, waiting[1] as HumanGate, run.state.resumeAt ?? "");
  }
  if (run.state.state === "needs_human" && !waiting && run.state.resumeAt) {
    run.state.rounds[run.state.resumeAt] = 0;
    rmSync(join(run.runDir, "blocker.md"), { force: true });
  }
  return null;
}

const MOST_STEPS = 60;

async function drive(run: Run): Promise<RunEnd> {
  approveGiven(run);
  const paused = resume(run);
  if (paused) return paused;
  let current = run.state.resumeAt ?? run.factory.workflow.stages[0].id;
  for (let count = 0; count < MOST_STEPS; count++) {
    const stage = findStage(run, current);
    if (!stage) return { line: `stopped at ${current}: no such stage`, state: run.state, code: 1 };
    const result = await step(run, stage);
    if (typeof result !== "string") return result;
    current = result;
    run.state.resumeAt = current;
    if (stage.id === run.options.stopAfter) {
      saveState(run);
      return {
        line: `factory: ${run.options.id} stopped after ${stage.id}`,
        state: run.state,
        code: 0,
      };
    }
  }
  const park = {
    failure: `${MOST_STEPS} steps without an end`,
    question: "Is the graph right?",
    resumeAt: current,
  };
  return parkRun(run, current, park);
}

function resumable(state: RunState): boolean {
  return ["queued", "running", "needs_human"].includes(state.state);
}

// A blocker is done once its run reached a draft PR or was approved to merge.
const BLOCKER_DONE = ["draft_pr", "approved"];

function openBlocker(options: RunOptions, blockedBy: string[]): string | null {
  const isOpen = (id: string) => {
    const state = readState(runDirOf(options.runsRoot, id, options.runsFolder));
    return !state || !BLOCKER_DONE.includes(state.state);
  };
  return blockedBy.find(isOpen) ?? null;
}

export async function runTicket(options: RunOptions): Promise<RunEnd> {
  const log = options.log ?? ((line: string) => console.log(line));
  const loaded = loadFactory(options.configRoot, options.id);
  if (isMissing(loaded)) {
    return { line: `stopped at ${loaded.stage}: ${loaded.why}`, state: null, code: 1 };
  }
  if (!loaded.ok) return { line: `stopped at blueprint: ${loaded.why}`, state: null, code: 1 };
  const blocker = openBlocker(options, loaded.value.ticket.blockedBy);
  if (blocker)
    return { line: `refused: ${options.id} is blocked by ${blocker}`, state: null, code: 1 };
  const runDir = runDirOf(options.runsRoot, options.id, options.runsFolder);
  const existing = options.fresh ? null : readState(runDir);
  if (existing && !resumable(existing)) {
    return {
      line: `factory: ${options.id} is already ${existing.state}`,
      state: existing,
      code: 0,
    };
  }
  const state =
    existing && resumable(existing) ? existing : startFresh(options, loaded.value, runDir);
  const run: Run = { options, factory: loaded.value, runDir, state, log };
  saveState(run);
  return drive(run);
}

// merge-approval: never a merge, only a pinned yes. With requireFreshBase a branch that is behind
// its base is marked stale, rebased, and verified again before the approval is pinned to the new
// head commit, so an approval never covers code nobody verified.
export function approveMerge(options: RunOptions): RunEnd {
  const loaded = loadFactory(options.configRoot, options.id);
  if (isMissing(loaded) || !loaded.ok) {
    return { line: "stopped at blueprint: the factory files are missing", state: null, code: 1 };
  }
  const runDir = runDirOf(options.runsRoot, options.id, options.runsFolder);
  const state = readState(runDir);
  if (!state || !["draft_pr", "stale"].includes(state.state)) {
    const where = state?.stage ?? loaded.value.workflow.stages.at(-1)?.id;
    return { line: `stopped at ${where}: merge-approval needs a draft PR first`, state, code: 1 };
  }
  const log = options.log ?? ((line: string) => console.log(line));
  const run: Run = { options, factory: loaded.value, runDir, state, log };
  return pinMergeApproval(run);
}

function refreshBase(run: Run): RunEnd | null {
  const base = run.options.base;
  if (!run.factory.governance.requireFreshBase || upToDate(run.options.workDir, base)) return null;
  run.state.state = "stale";
  run.state.reason = `branch is behind ${base}`;
  saveState(run);
  run.log(`stale: the branch is behind ${base}; rebasing and verifying again`);
  const rebased = git(run.options.workDir, "rebase", base);
  if (rebased.code !== 0) {
    git(run.options.workDir, "rebase", "--abort");
    const park = {
      failure: `rebase onto ${base} failed`,
      question: "Which side of the conflict wins?",
      resumeAt: run.state.stage,
    };
    return parkRun(run, run.state.stage, park);
  }
  return verifyAgain(run, "after the rebase");
}

// The gates run again on the head the approval will name. evidence.json then speaks for that head.
function verifyAgain(run: Run, when: string): RunEnd | null {
  const verify = run.factory.workflow.stages.find((stage) => stage.kind === "verify");
  const evidence = verifyNow(run);
  if (typeof evidence === "string" || !verify) {
    return parkRun(run, run.state.stage, {
      failure: "no verify stage",
      question: "Which gates run?",
      resumeAt: run.state.stage,
    });
  }
  writeJson(join(run.runDir, verify.output), evidence);
  run.log(`  ${evidence.line || `verify ${evidence.status}`} ${when}`);
  if (evidence.status === "GREEN") return null;
  const failure = `verify RED ${when}: gate ${evidence.failed} failed`;
  return parkRun(run, verify.id, {
    failure,
    question: "What broke when the base moved?",
    resumeAt: verify.id,
  });
}

function pinMergeApproval(run: Run): RunEnd {
  const parked = refreshBase(run);
  if (parked) return parked;
  const head = headSha(run.options.workDir);
  // A human may have rebased by hand since the last verify. Never pin a head the gates never saw.
  if (readEvidence(run)?.head !== head) {
    const red = verifyAgain(run, "on the new head");
    if (red) return red;
  }
  run.state.approvals = run.state.approvals.filter(
    (approval) => approval.gate !== "merge-approval",
  );
  run.state.approvals.push({ gate: "merge-approval", head, at: now() });
  run.state.state = "approved";
  run.state.reason = `merge-approval pinned to ${head.slice(0, 12)}`;
  saveState(run);
  return {
    line: `factory: ${run.options.id} approved for merge at ${head.slice(0, 12)}`,
    state: run.state,
    code: 0,
  };
}

// The last word before a merge: the merge approval must name the commit the branch is at now.
// Any commit after the approval, a rebase included, makes it stale until it is approved again.
export function checkMerge(options: RunOptions): RunEnd {
  const runDir = runDirOf(options.runsRoot, options.id, options.runsFolder);
  const state = readState(runDir);
  const approval = state?.approvals.find((given) => given.gate === "merge-approval");
  const head = headSha(options.workDir);
  if (!approval?.head) {
    return { line: `refused: ${options.id} has no merge approval`, state, code: 1 };
  }
  if (approval.head !== head) {
    const approved = approval.head.slice(0, 12);
    const now = head.slice(0, 12);
    const line = `stale: rebase and re-verify (approved at ${approved}, branch is at ${now})`;
    return { line, state, code: 1 };
  }
  return { line: `factory: ${options.id} may merge at ${head.slice(0, 12)}`, state, code: 0 };
}

// steer: leave a hint that the next stage of a parked run reads when it resumes.
export function steer(runsRoot: string, id: string, hint: string): string {
  const runDir = runDirOf(runsRoot, id);
  if (!existsSync(runDir)) return `no run ${id} yet`;
  const line = `- ${now()}: ${hint.trim()}\n`;
  const path = join(runDir, "hints.md");
  const before = existsSync(path) ? readFileSync(path, "utf8") : "# Hints from a human\n\n";
  writeFileSync(path, `${before}${line}`);
  return `hint saved for ${id}; run it again to resume`;
}
