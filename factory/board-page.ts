// The factory board page: one HTML string with its own CSS and script, so it needs no build step.
// It follows the agentic-ai-teammates look: Inter, a quiet grey frame, white cards,
// one yellow accent.
export function boardPage(columns: readonly string[], files: readonly string[]): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Factory board</title>
<style>${STYLE}</style>
</head>
<body>
<a class="skip" href="#board">Skip to the board</a>
<header class="top">
  <div class="brand"><span class="mark" aria-hidden="true"></span>Factory</div>
  <nav class="views" aria-label="Views">
    <button type="button" data-view="board" aria-pressed="true">Board</button>
    <button type="button" data-view="inbox" aria-pressed="false">Inbox
      <span class="count" id="inbox-count">0</span></button>
  </nav>
  <div class="who" id="who" role="status"></div>
</header>
<section class="stats" id="stats" aria-label="Totals"></section>
<main id="board" class="board" tabindex="-1"></main>
<main id="inbox" class="inbox" hidden></main>
<aside id="panel" class="panel" hidden aria-label="Run details"></aside>
<script>
const COLUMNS = ${JSON.stringify(columns)};
const FILES = ${JSON.stringify(files)};
${SCRIPT}
</script>
</body>
</html>
`;
}

const STYLE = `
@font-face { font-family: "Inter Variable"; src: url(/font.woff2) format("woff2");
  font-weight: 100 900; font-display: swap; }
:root {
  --bg: #fafafa; --fg: #151515; --soft: #6b6b6b; --line: #e6e6e6; --frame: #f3f3f3;
  --card: #ffffff; --accent: #faff69; --pass: #15803d; --pass-bg: #e7f6ec;
  --wait: #a16207; --wait-bg: #fdf3d7; --fail: #b42318; --fail-bg: #fdecea;
  --info: #1d4ed8; --radius: .5rem;
  font-family: "Inter Variable", Inter, system-ui, sans-serif; font-size: 14px;
  color: var(--fg); background: var(--bg);
}
* { box-sizing: border-box; }
[hidden] { display: none !important; }
body { margin: 0; min-height: 100vh; }
button, textarea { font: inherit; color: inherit; }
:focus-visible { outline: 2px solid var(--fg); outline-offset: 2px; }
.skip { position: absolute; left: -999px; }
.skip:focus { left: 12px; top: 12px; background: var(--card); padding: 6px 10px; z-index: 9; }
.top { display: flex; align-items: center; gap: 16px; height: 52px; padding: 0 20px;
  border-bottom: 1px solid var(--line); background: var(--card); }
.brand { display: flex; align-items: center; gap: 8px; font-weight: 650; letter-spacing: -.01em; }
.mark { width: 18px; height: 18px; border-radius: 5px; background: var(--fg);
  box-shadow: inset 0 0 0 5px var(--fg), inset 0 0 0 9px var(--accent); }
.views { display: flex; gap: 2px; background: var(--frame); padding: 3px; border-radius: 8px; }
.views button { border: 0; background: none; padding: 4px 12px; border-radius: 6px;
  cursor: pointer; color: var(--soft); display: flex; align-items: center; gap: 6px; }
.views button[aria-pressed="true"] { background: var(--card); color: var(--fg);
  box-shadow: 0 1px 2px rgb(0 0 0 / .06); }
.count { font-size: 11px; min-width: 18px; padding: 0 5px; border-radius: 9px;
  background: var(--fg); color: var(--card); text-align: center; }
.who { margin-left: auto; color: var(--soft); font-size: 13px; }
.who b { color: var(--fg); font-weight: 600; }
.stats { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); margin: 16px 20px 0;
  border: 1px solid var(--line); border-radius: 10px; background: var(--card); overflow: hidden; }
.stat { padding: 12px 16px; border-left: 1px solid var(--line); }
.stat:first-child { border-left: 0; }
.stat dt { font-size: 12px; color: var(--soft); }
.stat dd { margin: 2px 0 0; font-size: 22px; font-weight: 600; letter-spacing: -.02em;
  font-variant-numeric: tabular-nums; }
.board { display: flex; gap: 12px; padding: 16px 20px 24px; overflow-x: auto; align-items: start; }
.column {
  flex: 1 0 248px; max-width: 320px;
  background: var(--frame); border-radius: 12px; padding: 8px;
}
.column h2 { display: flex; align-items: center; gap: 8px; margin: 2px 4px 8px;
  font-size: 13px; font-weight: 600; }
.column.empty { flex: 0 0 150px; }
.column h2 { white-space: nowrap; }
.column h2 .n { color: var(--soft); font-weight: 500; }
.dot { width: 8px; height: 8px; border-radius: 50%; background: var(--soft); flex: none; }
.dot.Triage, .dot.Verifying { background: var(--info); }
.dot.Building { background: var(--fg); }
.dot.Plan.approval, .dot.Needs.you { background: var(--wait); }
.dot.PR.open, .dot.Approved { background: var(--pass); }
.none { margin: 4px; padding: 10px; color: var(--soft); font-size: 13px;
  border: 1px dashed #d6d6d6; border-radius: var(--radius); }
.card { display: block; width: 100%; text-align: left; background: var(--card);
  border: 1px solid var(--line); border-radius: var(--radius); padding: 10px 12px;
  margin-bottom: 8px; cursor: pointer; }
.card:hover { border-color: #cfcfcf; }
.card[aria-current="true"] { border-color: var(--fg); }
.row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.key { font-size: 12px; color: var(--soft); font-variant-numeric: tabular-nums; }
.badge { font-size: 11px; padding: 1px 6px; border-radius: 4px; background: var(--frame);
  color: var(--soft); }
.badge.high { background: var(--fail-bg); color: var(--fail); }
.badge.medium { background: var(--wait-bg); color: var(--wait); }
.title { margin: 6px 0 0; font-weight: 550; line-height: 1.35; display: -webkit-box;
  -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.line { margin: 6px 0 0; font-size: 12.5px; line-height: 1.4; }
.line.pass { color: var(--pass); }
.line.fail { color: var(--fail); }
.line.ask { color: var(--wait); background: var(--wait-bg); padding: 6px 8px; border-radius: 6px; }
.foot { margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--line);
  display: flex; gap: 10px; font-size: 12px; color: var(--soft); }
.foot .spend { margin-left: auto; font-variant-numeric: tabular-nums; }
.spin { width: 10px; height: 10px; border: 2px solid var(--line); border-top-color: var(--fg);
  border-radius: 50%; animation: turn 1s linear infinite; align-self: center; }
@keyframes turn { to { transform: rotate(1turn); } }
@media (prefers-reduced-motion: reduce) { .spin { animation: none; } }
.inbox { max-width: 820px; margin: 16px auto; padding: 0 20px; }
.inbox h2 { font-size: 15px; margin: 8px 0 12px; }
.item { display: grid; grid-template-columns: 1fr auto; gap: 4px 16px; align-items: center;
  background: var(--card); border: 1px solid var(--line); border-radius: 10px;
  padding: 12px 14px; margin-bottom: 8px; }
.item p { margin: 0; }
.item .need { grid-column: 1; color: var(--wait); font-size: 13px; }
.item button { grid-row: 1 / span 2; grid-column: 2; }
.empty { color: var(--soft); padding: 24px; text-align: center; border: 1px dashed #d6d6d6;
  border-radius: 10px; }
.panel { position: fixed; top: 0; right: 0; bottom: 0; width: min(560px, 100vw);
  background: var(--card); border-left: 1px solid var(--line);
  box-shadow: -12px 0 32px rgb(0 0 0 / .06); display: flex; flex-direction: column; z-index: 5; }
.panel header { padding: 16px 20px 12px; border-bottom: 1px solid var(--line); }
.panel h2 { margin: 6px 0 0; font-size: 17px; letter-spacing: -.01em; line-height: 1.3; }
.close { float: right; border: 0; background: none; font-size: 20px; cursor: pointer;
  color: var(--soft); line-height: 1; }
.body { overflow: auto; padding: 16px 20px 24px; }
.body h3 { font-size: 12px; color: var(--soft); font-weight: 600; margin: 18px 0 8px; }
.actions { display: grid; gap: 8px; background: var(--frame); border-radius: 10px; padding: 12px; }
.actions p { margin: 0; font-size: 13px; }
.primary, .plain { border-radius: 7px; padding: 7px 12px; cursor: pointer; font-weight: 550; }
.primary { background: var(--accent); border: 1px solid #d9de3c; }
.plain { background: var(--card); border: 1px solid var(--line); }
textarea { width: 100%; min-height: 64px; border: 1px solid var(--line); border-radius: 7px;
  padding: 8px; resize: vertical; background: var(--card); }
.said:empty { display: none; }
.said { font-size: 13px; padding: 8px 10px; border-radius: 7px; background: var(--card); }
ol.time { list-style: none; margin: 0; padding: 0; }
ol.time li { display: grid; grid-template-columns: 14px 1fr auto; gap: 10px; padding: 5px 0;
  font-size: 13px; position: relative; }
ol.time li::before { content: ""; position: absolute; left: 4px; top: 18px; bottom: -6px;
  width: 1px; background: var(--line); }
ol.time li:last-child::before { display: none; }
ol.time .dot { margin-top: 5px; }
.dot.done { background: var(--pass); }
.dot.refused { background: var(--fail); }
.dot.now { background: var(--card); box-shadow: inset 0 0 0 2px var(--fg); }
ol.time time { color: var(--soft); font-size: 12px; font-variant-numeric: tabular-nums; }
.tabs { display: flex; gap: 2px; flex-wrap: wrap; border-bottom: 1px solid var(--line); }
.tabs button { border: 0; background: none; padding: 6px 10px; cursor: pointer;
  color: var(--soft); border-bottom: 2px solid transparent; font-size: 13px; }
.tabs button[aria-selected="true"] { color: var(--fg); border-bottom-color: var(--fg); }
pre.file { margin: 0; padding: 12px; background: var(--bg); border: 1px solid var(--line);
  border-top: 0; border-radius: 0 0 8px 8px; font-size: 12px; line-height: 1.5;
  white-space: pre-wrap; word-break: break-word; max-height: 420px; overflow: auto; }
@media (max-width: 640px) {
  .top { padding: 0 12px; gap: 10px; }
  .stats { grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 12px 12px 0; }
  .stat { border-top: 1px solid var(--line); }
  .stat:nth-child(-n + 3) { border-top: 0; }
  .stat:nth-child(4) { border-left: 0; }
  .board { padding: 12px; scroll-snap-type: x mandatory; }
  .column { flex-basis: 84vw; scroll-snap-align: start; }
  .inbox { padding: 0 12px; }
}
`;

// The page script. It builds every node with textContent, so nothing from a run is read as HTML.
const SCRIPT = `
const state = { runs: [], me: { signedIn: false, name: null }, open: null, tab: null };
const WAITING = ["Plan approval", "Needs you", "PR open"];

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function money(value) {
  return "$" + value.toFixed(2);
}

function clock(stamp) {
  const date = new Date(stamp);
  return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

// What a run needs from a human, in the words the inbox and the card use.
function needOf(run) {
  if (run.gate === "plan-approval") return "Read the spec and approve the plan.";
  if (run.state === "stale") return "The base moved. Rebase, then verify again.";
  if (run.state === "needs_human") return run.question || run.reason || "It stopped. Steer it.";
  if (run.state === "draft_pr") return "The PR is open. Approve the merge.";
  return "";
}

function evidenceLine(run) {
  if (!run.evidence) return null;
  const green = run.evidence.status === "GREEN";
  const text = (green ? "Verified green at " : "Verify red at ") + run.evidence.head.slice(0, 7);
  return make("p", "line " + (green ? "pass" : "fail"), text);
}

function card(run) {
  const button = make("button", "card");
  button.type = "button";
  button.dataset.id = run.id;
  if (state.open === run.id) button.setAttribute("aria-current", "true");
  const top = make("div", "row");
  top.append(make("span", "key", run.id));
  if (run.type) top.append(make("span", "badge", run.type));
  if (run.risk) top.append(make("span", "badge " + run.risk, run.risk + " risk"));
  button.append(top, make("p", "title", run.title));
  const proof = evidenceLine(run);
  if (proof) button.append(proof);
  const need = needOf(run);
  if (need) button.append(make("p", "line ask", need));
  const foot = make("div", "foot");
  if (run.state === "running") foot.append(make("span", "spin"));
  foot.append(make("span", "", run.stage));
  if (run.round > 0) foot.append(make("span", "", "round " + run.round));
  foot.append(make("span", "spend", money(run.spend)));
  button.append(foot);
  button.addEventListener("click", () => openRun(run.id));
  return button;
}

function drawStats() {
  const stats = document.getElementById("stats");
  const waiting = state.runs.filter((run) => WAITING.includes(run.column)).length;
  const working = state.runs.filter((run) => run.state === "running").length;
  const open = state.runs.filter((run) => run.column === "PR open").length;
  const spend = state.runs.reduce((total, run) => total + run.spend, 0);
  const cells = [
    ["Runs", state.runs.length],
    ["Working now", working],
    ["Waiting for you", waiting],
    ["PRs open", open],
    ["Spend", money(spend)],
  ];
  stats.replaceChildren();
  for (const [label, value] of cells) {
    const cell = make("dl", "stat");
    cell.append(make("dt", "", label), make("dd", "", String(value)));
    stats.append(cell);
  }
  document.getElementById("inbox-count").textContent = String(waiting);
}

function drawBoard() {
  const board = document.getElementById("board");
  board.replaceChildren();
  for (const column of COLUMNS) {
    const runs = state.runs.filter((run) => run.column === column);
    const section = make("section", runs.length ? "column" : "column empty");
    section.setAttribute("aria-label", column);
    const heading = make("h2");
    heading.append(make("span", "dot " + column), column, make("span", "n", String(runs.length)));
    section.append(heading);
    if (runs.length === 0) section.append(make("p", "none", "None"));
    for (const run of runs) section.append(card(run));
    board.append(section);
  }
}

function drawInbox() {
  const inbox = document.getElementById("inbox");
  inbox.replaceChildren(make("h2", "", "Waiting for you"));
  const runs = state.runs.filter((run) => WAITING.includes(run.column));
  if (runs.length === 0) inbox.append(make("p", "empty", "Nothing waits for you."));
  for (const run of runs) {
    const item = make("div", "item");
    const title = make("p");
    title.append(make("span", "key", run.id + "  "), run.title);
    const open = make("button", "plain", "Open");
    open.type = "button";
    open.setAttribute("aria-label", "Open " + run.id);
    open.addEventListener("click", () => openRun(run.id));
    item.append(title, open, make("p", "need", needOf(run)));
    inbox.append(item);
  }
}

function drawWho() {
  const who = document.getElementById("who");
  who.replaceChildren();
  if (state.me.signedIn) who.append("Signed in as ", make("b", "", state.me.name));
  else who.append("Read only. Sign in with the link the board printed.");
}

async function post(path, body) {
  const options = { method: "POST", headers: { "Content-Type": "application/json" } };
  options.body = JSON.stringify(body || {});
  const response = await fetch(path, options);
  const answer = await response.json();
  return answer.line;
}

function actionButton(label, className, path, said, body) {
  const button = make("button", className, label);
  button.type = "button";
  button.addEventListener("click", async () => {
    button.disabled = true;
    said.textContent = await post(path, body ? body() : null);
    button.disabled = false;
    await refresh();
  });
  return button;
}

function drawActions(run) {
  const box = make("div", "actions");
  const said = make("p", "said");
  said.setAttribute("role", "status");
  const need = needOf(run);
  box.append(make("p", "", need || "Nothing waits for you on this run."));
  if (!state.me.signedIn) {
    box.append(make("p", "", "Sign in with the link the board printed to approve or steer."));
    return box;
  }
  const base = "/api/runs/" + encodeURIComponent(run.id);
  if (run.gate === "plan-approval") {
    box.append(actionButton("Approve plan", "primary", base + "/approve-plan", said));
  }
  if (run.state === "draft_pr") {
    box.append(actionButton("Approve merge", "primary", base + "/approve-merge", said));
  }
  if (run.state === "needs_human" || run.state === "stale") {
    const hint = make("textarea");
    hint.setAttribute("aria-label", "Hint for the next try");
    hint.placeholder = "What should the next try do differently?";
    const send = () => ({ hint: hint.value });
    box.append(hint, actionButton("Save hint", "plain", base + "/steer", said, send));
  }
  box.append(said);
  return box;
}

function outcomeClass(outcome) {
  if (/fail|red|refus|park|block/i.test(outcome)) return "refused";
  return "done";
}

// Stages and approvals in the order they happened, then the stage working now.
function timelineRows(run) {
  const rows = run.history.map((record) => ({
    at: record.at,
    dot: outcomeClass(record.outcome),
    label: record.stage + " round " + record.round + ": " + record.outcome,
  }));
  for (const approval of run.approvals) {
    const who = approval.by ? " by " + approval.by : "";
    rows.push({ at: approval.at, dot: "done", label: approval.gate + " approved" + who });
  }
  rows.sort((first, second) => first.at.localeCompare(second.at));
  if (run.state === "running" || run.state === "queued") {
    rows.push({ at: "", dot: "now", label: run.stage + " now" });
  }
  return rows;
}

function drawTimeline(run) {
  const list = make("ol", "time");
  for (const row of timelineRows(run)) {
    const item = make("li");
    item.append(make("span", "dot " + row.dot), make("span", "", row.label));
    item.append(make("time", "", row.at ? clock(row.at) : ""));
    list.append(item);
  }
  return list;
}

async function showFile(run, name, holder) {
  state.tab = name;
  const path = "/api/runs/" + encodeURIComponent(run.id) + "/files/" + name;
  const text = await (await fetch(path)).text();
  for (const tab of holder.querySelectorAll("[role=tab]")) {
    tab.setAttribute("aria-selected", String(tab.dataset.name === name));
  }
  holder.querySelector("pre").textContent = text;
}

function drawFiles(run, names) {
  const holder = make("div");
  const tabs = make("div", "tabs");
  tabs.setAttribute("role", "tablist");
  for (const name of names) {
    const tab = make("button", "", name);
    tab.type = "button";
    tab.dataset.name = name;
    tab.setAttribute("role", "tab");
    tab.addEventListener("click", () => showFile(run, name, holder));
    tabs.append(tab);
  }
  holder.append(tabs, make("pre", "file"));
  const first = names.includes(state.tab) ? state.tab : names[0];
  if (first) showFile(run, first, holder);
  return holder;
}

async function openRun(id) {
  state.open = id;
  const answer = await (await fetch("/api/runs/" + encodeURIComponent(id))).json();
  const run = answer.run;
  const panel = document.getElementById("panel");
  const header = make("header");
  const close = make("button", "close", "×");
  close.type = "button";
  close.setAttribute("aria-label", "Close the run panel");
  close.addEventListener("click", closeRun);
  const top = make("div", "row");
  top.append(make("span", "key", run.id), make("span", "badge", run.column));
  header.append(close, top, make("h2", "", run.title));
  const body = make("div", "body");
  body.append(drawActions(run), make("h3", "", "Timeline"), drawTimeline(run));
  if (answer.files.length > 0) body.append(make("h3", "", "Files"), drawFiles(run, answer.files));
  panel.replaceChildren(header, body);
  panel.hidden = false;
  drawBoard();
}

function closeRun() {
  state.open = null;
  document.getElementById("panel").hidden = true;
  drawBoard();
}

function show(view) {
  for (const button of document.querySelectorAll("[data-view]")) {
    button.setAttribute("aria-pressed", String(button.dataset.view === view));
  }
  document.getElementById("board").hidden = view !== "board";
  document.getElementById("inbox").hidden = view !== "inbox";
}

async function refresh() {
  state.runs = await (await fetch("/api/runs")).json();
  state.me = await (await fetch("/api/me")).json();
  drawStats();
  drawBoard();
  drawInbox();
  drawWho();
}

for (const button of document.querySelectorAll("[data-view]")) {
  button.addEventListener("click", () => show(button.dataset.view));
}
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && state.open) closeRun();
});
refresh();
setInterval(refresh, 3000);
`;
