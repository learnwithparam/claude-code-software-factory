// bin/factory board: every run on one page, in six columns.
// GET /api/runs reads each .ai-sdlc/runs/*/state.json. A parked run shows its one question.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { Hono } from "hono";
import { RUNS } from "./config";
import { readState } from "./run";
import type { HumanGate, RunState } from "./schema";

export const COLUMNS = ["Queued", "Triage", "Building", "Verifying", "Needs you", "Done"] as const;
export type Column = (typeof COLUMNS)[number];

export type BoardRun = {
  id: string;
  column: Column;
  state: string;
  stage: string;
  reason: string;
  question: string | null;
  updatedAt: string;
};

// Which column a run sits in. Stage ids come from each repo's workflows.json, so the column is
// read from the stage's name: anything not yet building is triage, verify and review are checks.
export function columnOf(state: RunState): Column {
  if (state.state === "queued") return "Queued";
  if (state.state === "needs_human" || state.state === "stale") return "Needs you";
  if (state.state === "draft_pr" || state.state === "approved") return "Done";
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

export function listRuns(runsRoot: string): BoardRun[] {
  const folder = join(runsRoot, RUNS);
  if (!existsSync(folder)) return [];
  const runs: BoardRun[] = [];
  for (const id of readdirSync(folder).sort()) {
    const state = readState(join(folder, id));
    if (!state) continue;
    const { stage, reason, question, updatedAt } = state;
    runs.push({
      id,
      column: columnOf(state),
      state: state.state,
      stage,
      reason,
      question,
      updatedAt,
    });
  }
  return runs;
}

const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Factory board</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 0; background: #f6f6f4; color: #1d1d1b; }
  h1 { font-size: 1.2rem; margin: 1rem; }
  main { display: grid; grid-template-columns: repeat(6, minmax(10rem, 1fr)); gap: .75rem; }
  main { padding: 0 1rem 1rem; }
  section { background: #fff; border: 1px solid #ddd; border-radius: 8px; padding: .5rem; }
  section { min-height: 8rem; }
  h2 { font-size: .9rem; margin: 0 0 .5rem; }
  article { border: 1px solid #ccc; border-radius: 6px; padding: .4rem; margin-bottom: .4rem; }
  article p { margin: .2rem 0; font-size: .85rem; }
  .ask { color: #8a1c00; }
</style>
</head>
<body>
<h1>Factory board</h1>
<main id="board"></main>
<script>
const columns = ${JSON.stringify(COLUMNS)};
function card(run) {
  const article = document.createElement("article");
  const title = document.createElement("strong");
  title.textContent = run.id;
  const stage = document.createElement("p");
  stage.textContent = run.stage + ": " + (run.reason || run.state);
  article.append(title, stage);
  if (run.question) {
    const ask = document.createElement("p");
    ask.className = "ask";
    ask.textContent = run.question;
    article.append(ask);
  }
  return article;
}
async function draw() {
  const runs = await (await fetch("/api/runs")).json();
  const board = document.getElementById("board");
  board.replaceChildren();
  for (const column of columns) {
    const section = document.createElement("section");
    const heading = document.createElement("h2");
    heading.textContent = column;
    section.append(heading);
    for (const run of runs.filter((item) => item.column === column)) section.append(card(run));
    board.append(section);
  }
}
draw();
setInterval(draw, 3000);
</script>
</body>
</html>
`;

export function createBoard(runsRoot: string): Hono {
  const app = new Hono();
  app.get("/api/runs", (context) => context.json(listRuns(runsRoot)));
  app.get("/", (context) => context.html(PAGE));
  return app;
}
