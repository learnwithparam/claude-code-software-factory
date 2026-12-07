// The board page's script, kept as a string so the page needs no build step.
// Routes: / is the board, /inbox lists what waits for a human, /runs/<id> is one run full screen.
// It builds every node with textContent, so nothing from a run is ever read as HTML.
export const BOARD_SCRIPT = `
const state = { runs: [], me: { signedIn: false, name: null }, mine: false, run: null };
const WAITING = ["Plan approval", "Needs you", "PR open"];
const PIPELINE = ["triage", "spec", "plan-approval", "build", "verify", "review", "pr",
  "merge-approval"];
const GATES = { "plan-approval": "Plan approved", "merge-approval": "Merge approved" };
const TABS = [
  ["spec.md", "Spec"], ["change.diff", "Changes"], ["verify.log", "Checks"],
  ["review.md", "Review"], ["pr-body.md", "Pull request"], ["blocker.md", "Blocker"],
  ["hints.md", "Hints"], ["triage.json", "Triage"], ["ticket.md", "Ticket"],
];
const SVG = "http://www.w3.org/2000/svg";
const PATHS = {
  back: "M10 4 6 8l4 4", up: "M4 10l4-4 4 4", down: "M4 6l4 4 4-4",
  pass: "M3.5 8.5 6.5 11.5 12.5 4.5", fail: "M4.5 4.5l7 7m0-7-7 7",
};

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function icon(name) {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG, "path");
  path.setAttribute("d", PATHS[name]);
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "1.6");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  svg.append(path);
  return svg;
}

function slug(text) {
  return text.toLowerCase().replace(/[^a-z]+/g, "-");
}

function money(value) {
  return "$" + value.toFixed(2);
}

function minutes(seconds) {
  if (seconds < 60) return seconds + "s";
  return Math.round(seconds / 60) + "m";
}

function clock(stamp) {
  return new Date(stamp).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function ago(stamp) {
  const seconds = (Date.now() - new Date(stamp).getTime()) / 1000;
  if (seconds < 90) return "just now";
  if (seconds < 3600) return Math.round(seconds / 60) + " min ago";
  if (seconds < 86400) return Math.round(seconds / 3600) + " h ago";
  return new Date(stamp).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

// What a run needs from a human, in the words the card, the inbox and the run page share.
function needOf(run) {
  if (run.gate === "plan-approval") return "Read the spec and approve the plan";
  if (run.state === "stale") return "The base moved: rebase, then verify again";
  if (run.state === "needs_human") return run.question || run.reason || "It stopped: steer it";
  if (run.state === "draft_pr") return "Review the pull request and approve the merge";
  return "";
}

function whyOf(run) {
  if (run.gate === "plan-approval") {
    return "Nothing is built until you approve. Read the spec and its acceptance lines first.";
  }
  if (run.state === "draft_pr") {
    return "Every gate passed. A merge needs a human, and your name is saved with it.";
  }
  return "Write what the next try should do differently. It is saved to hints.md.";
}

function evidenceSay(run) {
  if (!run.evidence) return null;
  const head = run.evidence.head.slice(0, 7);
  if (run.evidence.status === "GREEN") {
    return make("p", "say pass", run.evidence.gates.length + " gates green at " + head);
  }
  const failed = run.evidence.failed ? ": " + run.evidence.failed + " failed" : "";
  return make("p", "say fail", "Verify red at " + head + failed);
}

function roundsOf(run, stage) {
  return run.history.filter((record) => record.stage === stage).length;
}

function refused(outcome) {
  return /fail|red|refus|park|block/i.test(outcome);
}

// Each pipeline step: done, refused, now or todo, read from the run's own history.
function stepsOf(run) {
  const seen = run.history.map((record) => record.stage);
  const names = PIPELINE.slice();
  for (const stage of seen) if (!names.includes(stage)) names.splice(names.length - 1, 0, stage);
  return names.map((name) => {
    if (GATES[name]) {
      const signed = run.approvals.find((approval) => approval.gate === name);
      const waiting = run.gate === name || (name === "merge-approval" && run.state === "draft_pr");
      let status = "todo";
      if (signed) status = "done";
      else if (waiting) status = "now";
      return { name, label: GATES[name], status, gate: true, signed };
    }
    const records = run.history.filter((record) => record.stage === name);
    const last = records[records.length - 1];
    let status = "todo";
    if (last) status = refused(last.outcome) ? "refused" : "done";
    if (run.stage === name && (run.state === "running" || run.state === "queued")) status = "now";
    return { name, label: name, status, gate: false, rounds: records.length };
  });
}

function pipe(run) {
  const bar = make("div", "pipe");
  bar.setAttribute("aria-hidden", "true");
  for (const step of stepsOf(run)) {
    bar.append(make("i", step.status + (step.gate ? " gate" : "")));
  }
  return bar;
}

function chips(run, holder) {
  if (run.type) holder.append(make("span", "chip", run.type));
  if (run.risk) holder.append(make("span", "chip risk-" + run.risk, run.risk + " risk"));
}

function card(run) {
  const need = needOf(run);
  const box = make("article", need ? "card ask" : "card");
  const top = make("div", "row");
  top.append(make("span", "key", run.id));
  chips(run, top);
  const title = make("a", "title", run.title);
  title.href = "/runs/" + encodeURIComponent(run.id);
  title.dataset.link = "";
  const cover = make("span", "cover");
  cover.setAttribute("aria-hidden", "true");
  title.append(cover);
  box.append(top, title, pipe(run));
  const proof = evidenceSay(run);
  if (proof) box.append(proof);
  if (need) box.append(make("p", "say ask", need));
  const foot = make("div", "foot");
  if (run.state === "running") foot.append(make("span", "spin"));
  const round = run.round > 1 ? " round " + run.round : "";
  foot.append(make("span", "", run.stage + round), make("span", "", ago(run.updatedAt)));
  foot.append(make("span", "end", money(run.spend)));
  box.append(foot);
  return box;
}

function ordered() {
  const list = [];
  for (const column of COLUMNS) {
    for (const run of state.runs) if (run.column === column) list.push(run);
  }
  return list;
}

function drawMeter() {
  const waiting = state.runs.filter((run) => WAITING.includes(run.column)).length;
  const working = state.runs.filter((run) => run.state === "running").length;
  const open = state.runs.filter((run) => run.column === "PR open").length;
  const spend = state.runs.reduce((total, run) => total + run.spend, 0);
  const cells = [["Working", working], ["Waiting for you", waiting], ["PRs open", open],
    ["Spend", money(spend)]];
  const meter = document.getElementById("meter");
  meter.replaceChildren();
  for (const [label, value] of cells) {
    const cell = make("div");
    cell.append(make("dt", "", label), make("dd", "", String(value)));
    meter.append(cell);
  }
  const runs = state.runs.length;
  document.getElementById("board-count").textContent = runs + (runs === 1 ? " run" : " runs");
  document.getElementById("inbox-count").textContent = waiting ? String(waiting) : "";
}

function drawLanes() {
  const lanes = document.getElementById("lanes");
  lanes.replaceChildren();
  for (const column of COLUMNS) {
    const lane = make("a");
    lane.href = "/#" + slug(column);
    lane.dataset.lane = slug(column);
    const count = state.runs.filter((run) => run.column === column).length;
    lane.append(make("span", "dot c-" + slug(column)), column, make("span", "n", String(count)));
    lanes.append(lane);
  }
}

function drawBoard() {
  const board = document.getElementById("board");
  board.replaceChildren();
  const shown = state.mine ? state.runs.filter((run) => WAITING.includes(run.column)) : state.runs;
  const empty = [];
  for (const column of COLUMNS) {
    const runs = shown.filter((run) => run.column === column);
    const gate = WAITING.includes(column);
    if (runs.length === 0) {
      empty.push(column);
      continue;
    }
    const section = make("section", gate ? "column gate" : "column");
    section.id = slug(column);
    section.setAttribute("aria-label", column);
    const heading = make("h2");
    heading.append(make("span", "dot c-" + slug(column)), column);
    heading.append(make("span", "n", String(runs.length)));
    if (gate) heading.append(make("span", "human", "Your move"));
    section.append(heading);
    for (const run of runs) section.append(card(run));
    board.append(section);
  }
  if (empty.length > 0) board.append(emptyStages(empty));
  if (shown.length === 0) {
    const calm = make("div", "calm");
    calm.append(make("b", "", state.mine ? "Nothing waits for you" : "No runs yet"));
    calm.append(state.mine ? "Every run is working or done." : "Start one with bun run factory.");
    board.replaceChildren(calm);
  }
}

// Stages with no runs sit together in one quiet list at the end, so full lanes stay side by side.
function emptyStages(columns) {
  const section = make("section", "empty-stages");
  section.setAttribute("aria-labelledby", "empty-stages-head");
  const heading = make("h2", "", "Empty stages");
  heading.id = "empty-stages-head";
  const list = make("ul");
  for (const column of columns) {
    const row = make("li");
    row.id = slug(column);
    row.append(make("span", "dot c-" + slug(column)), column, make("span", "n", "0"));
    list.append(row);
  }
  section.append(heading, list);
  return section;
}

function drawInbox() {
  const inbox = document.getElementById("inbox");
  inbox.replaceChildren();
  const runs = ordered().filter((run) => WAITING.includes(run.column));
  const sub = runs.length === 1 ? "1 run waits for you" : runs.length + " runs wait for you";
  document.getElementById("inbox-sub").textContent = sub;
  if (runs.length === 0) {
    const calm = make("div", "calm");
    calm.append(make("b", "", "You are all caught up"), "New approvals and stops show up here.");
    inbox.append(calm);
  }
  for (const run of runs) {
    const item = make("article", "item");
    const top = make("div", "row");
    top.append(make("span", "key", run.id), make("b", "", run.title));
    const open = make("a", "button open", "Open run");
    open.href = "/runs/" + encodeURIComponent(run.id);
    open.dataset.link = "";
    item.append(top, open, make("p", "need", needOf(run) + ". " + run.column + ", " +
      ago(run.updatedAt) + "."));
    inbox.append(item);
  }
}

function initials(name) {
  const parts = name.split(/\\s+/).filter(Boolean);
  const firsts = parts.slice(0, 2).map((part) => part[0].toUpperCase());
  return firsts.join("");
}

function drawWho() {
  const who = document.getElementById("who");
  who.replaceChildren();
  if (state.me.signedIn) {
    const text = make("span");
    text.append("Signed in as ", make("b", "", state.me.name));
    who.append(make("span", "avatar", initials(state.me.name)), text);
    return;
  }
  who.append("Read only. To approve, open the sign-in link that bun bin/factory board printed.");
}

async function post(path, body) {
  const options = { method: "POST", headers: { "Content-Type": "application/json" } };
  options.body = JSON.stringify(body || {});
  const response = await fetch(path, options);
  const answer = await response.json();
  return answer.line;
}

function action(label, className, path, said, body) {
  const button = make("button", "button " + className, label);
  button.type = "button";
  button.addEventListener("click", async () => {
    button.disabled = true;
    said.textContent = await post(path, body ? body() : null);
    button.disabled = false;
    await refresh();
  });
  return button;
}

// The decision a human makes on this run, with the one button that makes it.
function drawMove(run) {
  const need = needOf(run);
  if (!need) return null;
  const box = make("section", "move");
  box.setAttribute("aria-label", "Your decision");
  box.append(make("h2", "", need), make("p", "", whyOf(run)));
  const said = make("p", "said");
  said.setAttribute("role", "status");
  if (!state.me.signedIn) {
    box.append(make("p", "", "You are read only. Open the sign-in link that " +
      "bun bin/factory board printed in your terminal, then come back here."));
    return box;
  }
  const base = "/api/runs/" + encodeURIComponent(run.id);
  const buttons = make("div", "buttons");
  if (run.gate === "plan-approval") {
    buttons.append(action("Approve plan", "go", base + "/approve-plan", said));
  }
  if (run.state === "draft_pr") {
    buttons.append(action("Approve merge", "go", base + "/approve-merge", said));
  }
  if (run.state === "needs_human" || run.state === "stale") {
    const field = "hint-" + run.id;
    const label = make("label", "", "Hint for the next try");
    label.htmlFor = field;
    const hint = make("textarea");
    hint.id = field;
    box.append(label, hint);
    buttons.append(action("Save hint", "", base + "/steer", said, () => ({ hint: hint.value })));
  }
  buttons.append(said);
  box.append(buttons);
  return box;
}

function drawStepper(run) {
  const list = make("ol", "stepper");
  list.setAttribute("aria-label", "Pipeline");
  for (const step of stepsOf(run)) {
    const item = make("li", step.status + (step.gate ? " gate" : ""));
    item.append(make("span", "node"), make("b", "", step.label));
    let note = { done: "done", refused: "failed", now: "now", todo: "not yet" }[step.status];
    if (step.gate && step.status === "now") note = "waiting for you";
    if (step.signed && step.signed.by) note = "by " + step.signed.by;
    if (step.rounds > 1) note += ", " + step.rounds + " rounds";
    item.append(make("span", "", note));
    list.append(item);
  }
  return list;
}

function strip(text) {
  return text.replace(/^---\\n[\\s\\S]*?\\n---\\n/, "");
}

// Inline code and bold, as text nodes and elements.
function inline(text, holder) {
  const parts = text.split(/(\\x60[^\\x60]+\\x60|\\*\\*[^*]+\\*\\*)/);
  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith("\\x60")) holder.append(make("code", "", part.slice(1, -1)));
    else if (part.startsWith("**")) holder.append(make("strong", "", part.slice(2, -2)));
    else holder.append(part);
  }
  return holder;
}

function tableOf(lines) {
  const table = make("table");
  const rows = lines.filter((line) => !/^\\|[\\s:|-]+\\|$/.test(line));
  rows.forEach((line, index) => {
    const row = make("tr");
    const cells = line.replace(/^\\||\\|$/g, "").split("|");
    for (const cell of cells) row.append(inline(cell.trim(), make(index ? "td" : "th")));
    table.append(row);
  });
  return table;
}

// A small markdown reader: headings, lists, tables, fenced code and paragraphs.
function markdown(text) {
  const doc = make("div", "doc");
  const lines = strip(text).split("\\n");
  let list = null;
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (line.startsWith("\\x60\\x60\\x60")) {
      const code = [];
      while (++index < lines.length && !lines[index].startsWith("\\x60\\x60\\x60")) {
        code.push(lines[index]);
      }
      const pre = make("pre");
      pre.append(make("code", "", code.join("\\n")));
      doc.append(pre);
      list = null;
      continue;
    }
    if (line.startsWith("|")) {
      const rows = [];
      while (index < lines.length && lines[index].startsWith("|")) rows.push(lines[index++]);
      index--;
      doc.append(tableOf(rows));
      list = null;
      continue;
    }
    const heading = line.match(/^(#{1,3})\\s+(.*)$/);
    const bullet = line.match(/^\\s*(?:[-*]|\\d+\\.)\\s+(.*)$/);
    if (heading) {
      doc.append(inline(heading[2], make("h" + heading[1].length)));
      list = null;
    } else if (bullet) {
      if (!list) {
        list = make(/^\\s*\\d/.test(line) ? "ol" : "ul");
        doc.append(list);
      }
      list.append(inline(bullet[1], make("li")));
    } else if (line.trim()) {
      doc.append(inline(line, make("p")));
      list = null;
    } else {
      list = null;
    }
  }
  return doc;
}

function diffFiles(text) {
  const files = [];
  let file = null;
  for (const line of text.split("\\n")) {
    if (line.startsWith("diff --git ")) {
      const path = line.split(" b/").pop();
      file = { path, lines: [], plus: 0, minus: 0 };
      files.push(file);
      continue;
    }
    if (!file || /^(index |--- |\\+\\+\\+ |new file|deleted file|similarity)/.test(line)) continue;
    if (line.startsWith("+")) file.plus++;
    if (line.startsWith("-")) file.minus++;
    file.lines.push(line);
  }
  return files;
}

function drawDiff(text) {
  const holder = make("div");
  const files = diffFiles(text);
  const plus = files.reduce((total, file) => total + file.plus, 0);
  const minus = files.reduce((total, file) => total + file.minus, 0);
  const sum = make("p", "diffsum");
  sum.append(files.length + (files.length === 1 ? " file changed, " : " files changed, "));
  const added = make("span", "plus", plus + " added");
  sum.append(added, ", ", make("span", "minus", minus + " removed"));
  holder.append(sum);
  for (const file of files) {
    const box = make("details", "files");
    box.open = files.length <= 8;
    const head = make("summary");
    const counts = make("span", "end");
    counts.append(make("span", "plus", "+" + file.plus), make("span", "minus", "-" + file.minus));
    head.append(make("span", "path", file.path), counts);
    const code = make("pre", "code");
    for (const line of file.lines) {
      let kind = "";
      if (line.startsWith("@@")) kind = "hunk";
      else if (line.startsWith("+")) kind = "add";
      else if (line.startsWith("-")) kind = "del";
      code.append(make("span", kind, line));
    }
    box.append(head, code);
    holder.append(box);
  }
  return holder;
}

function drawChecks(text) {
  const holder = make("div");
  const gates = make("div", "gates");
  for (const line of text.split("\\n")) {
    const found = line.match(/^GATE (\\S+) (PASS|FAIL):?\\s*(.*)$/);
    if (!found) continue;
    const pass = found[2] === "PASS";
    const row = make("div", "gaterow");
    const sign = make("span", pass ? "mark-pass" : "mark-fail");
    sign.append(icon(pass ? "pass" : "fail"));
    sign.setAttribute("aria-label", pass ? "passed" : "failed");
    row.append(sign, make("b", "", found[1]), make("span", "detail", found[3]));
    gates.append(row);
  }
  if (gates.children.length) holder.append(gates);
  const raw = make("details", "raw");
  raw.append(make("summary", "", "Full verify log"), make("pre", "", text));
  holder.append(raw);
  return holder;
}

function drawTriage(text) {
  const triage = JSON.parse(text);
  const doc = make("div", "doc");
  const props = make("dl", "props");
  for (const [label, value] of [["Type", triage.type], ["Risk", triage.risk]]) {
    if (value) props.append(make("dt", "", label), make("dd", "", value));
  }
  doc.append(props);
  for (const [label, items] of [["Files it expects to touch", triage.files],
    ["Questions for a human", triage.questions], ["Assumptions", triage.assumptions]]) {
    if (!Array.isArray(items) || items.length === 0) continue;
    doc.append(make("h2", "", label));
    const list = make("ul");
    for (const item of items) list.append(inline(String(item), make("li")));
    doc.append(list);
  }
  return doc;
}

async function fileText(run, name) {
  const path = "/api/runs/" + encodeURIComponent(run.id) + "/files/" + name;
  const response = await fetch(path);
  return response.ok ? response.text() : "";
}

async function drawJudge(run) {
  const text = await fileText(run, "judge.json");
  const verdict = text ? JSON.parse(text).structured_output : null;
  if (!verdict || typeof verdict.score !== "number") return null;
  const box = make("section", "judge");
  const head = make("h3");
  head.append("UI judge", make("span", "score", verdict.score + " / 10"));
  box.append(head, make("p", "note", "Advisory: it never changes the run's state."));
  const list = make("ul");
  for (const reason of verdict.reasons || []) list.append(inline(String(reason), make("li")));
  box.append(list);
  return box;
}

async function drawPane(run, name, pane) {
  pane.replaceChildren(make("p", "loading", "Loading " + name));
  const text = await fileText(run, name);
  let body;
  if (name === "change.diff") body = drawDiff(text);
  else if (name === "verify.log") body = drawChecks(text);
  else if (name === "triage.json") body = drawTriage(text);
  else body = markdown(text);
  pane.replaceChildren(body);
  if (name === "review.md" && state.run.files.includes("judge.json")) {
    const judge = await drawJudge(run);
    if (judge) pane.append(judge);
  }
}

function firstTab(run, tabs) {
  const asked = new URLSearchParams(location.search).get("tab");
  const named = tabs.find(([, label]) => slug(label) === asked);
  if (named) return named[0];
  let want = "spec.md";
  if (run.state === "draft_pr") want = "pr-body.md";
  if (run.state === "needs_human") want = state.run.files.includes("blocker.md") ? "blocker.md"
    : "verify.log";
  return tabs.some(([name]) => name === want) ? want : tabs[0][0];
}

function drawTabs(run) {
  const holder = make("div");
  const tabs = TABS.filter(([name]) => state.run.files.includes(name));
  if (tabs.length === 0) {
    holder.append(make("p", "missing", "This run has written no files yet."));
    return holder;
  }
  const bar = make("div", "tabs");
  bar.setAttribute("role", "tablist");
  bar.setAttribute("aria-label", "Run files");
  const pane = make("div", "pane");
  pane.setAttribute("role", "tabpanel");
  pane.id = "pane";
  const pick = (name, label) => {
    for (const tab of bar.children) tab.setAttribute("aria-selected", tab.dataset.name === name);
    const url = new URL(location.href);
    url.searchParams.set("tab", slug(label));
    history.replaceState(history.state, "", url);
    drawPane(run, name, pane);
  };
  for (const [name, label] of tabs) {
    const tab = make("button", "", label);
    tab.type = "button";
    tab.dataset.name = name;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", "pane");
    tab.addEventListener("click", () => pick(name, label));
    bar.append(tab);
  }
  const start = firstTab(run, tabs);
  holder.append(bar, pane);
  pick(start, tabs.find(([name]) => name === start)[1]);
  return holder;
}

function prop(list, label, value) {
  if (value === null || value === undefined || value === "") return;
  const cell = make("dd");
  if (typeof value === "string" || typeof value === "number") cell.append(String(value));
  else cell.append(value);
  list.append(make("dt", "", label), cell);
}

function timelineRows(run) {
  const rows = run.history.map((record) => ({
    at: record.at,
    dot: refused(record.outcome) ? "refused" : "done",
    label: record.stage + (record.round > 1 ? " round " + record.round : "") + ": " +
      record.outcome,
  }));
  for (const approval of run.approvals) {
    const label = GATES[approval.gate] || approval.gate;
    rows.push({ at: approval.at, dot: "signed", label: label + (approval.by ? " by " +
      approval.by : "") });
  }
  rows.sort((first, second) => first.at.localeCompare(second.at));
  if (run.state === "running" || run.state === "queued") {
    rows.push({ at: "", dot: "now", label: run.stage + " is working now" });
  }
  return rows;
}

function drawSide(run) {
  const side = make("aside", "run-side");
  side.setAttribute("aria-label", "Run properties");
  const props = make("dl", "props");
  const status = make("span", "row");
  status.append(make("span", "dot c-" + slug(run.column)), run.column);
  prop(props, "Status", status);
  prop(props, "Stage", run.stage + (run.round > 1 ? ", round " + run.round : ""));
  prop(props, "Type", run.type);
  if (run.risk) {
    const risk = make("span", "chip risk-" + run.risk, run.risk);
    prop(props, "Risk", risk);
  }
  if (run.evidence) {
    const base = run.evidence.base ? run.evidence.base.slice(0, 7) + " to " : "";
    prop(props, "Commits", base + run.evidence.head.slice(0, 7));
  }
  if (run.history.length) prop(props, "Started", clock(run.history[0].at));
  prop(props, "Updated", clock(run.updatedAt));
  side.append(props);
  if (run.stages.length) {
    side.append(make("h2", "side-h", "Model work per stage"));
    const table = make("table", "costs");
    const head = make("tr");
    for (const label of ["Stage", "Turns", "Time", "Spend"]) head.append(make("th", "", label));
    table.append(head);
    let turns = 0;
    let seconds = 0;
    const place = (stage) => PIPELINE.indexOf(stage.stage);
    const stages = run.stages.slice().sort((first, second) => place(first) - place(second));
    for (const stage of stages) {
      const row = make("tr");
      row.append(make("td", "", stage.stage), make("td", "", String(stage.turns)));
      row.append(make("td", "", minutes(stage.seconds)), make("td", "", money(stage.spend)));
      table.append(row);
      turns += stage.turns;
      seconds += stage.seconds;
    }
    const total = make("tr", "total");
    total.append(make("td", "", "Total"), make("td", "", String(turns)));
    total.append(make("td", "", minutes(seconds)), make("td", "", money(run.spend)));
    table.append(total);
    side.append(table);
  }
  side.append(make("h2", "side-h", "Activity"));
  const list = make("ol", "time");
  for (const row of timelineRows(run)) {
    const item = make("li");
    const text = make("span", "", row.label);
    if (row.at) text.append(make("time", "", clock(row.at)));
    item.append(make("span", "dot " + row.dot), text);
    list.append(item);
  }
  side.append(list);
  return side;
}

function neighbours(id) {
  const list = ordered();
  const index = list.findIndex((run) => run.id === id);
  return { list, index, before: list[index - 1], after: list[index + 1] };
}

function stepButton(name, label, target) {
  const button = make("button", "square");
  button.type = "button";
  button.setAttribute("aria-label", label);
  button.append(icon(name));
  if (!target) button.disabled = true;
  else button.addEventListener("click", () => goTo("/runs/" + encodeURIComponent(target.id)));
  return button;
}

function drawBar(run) {
  const bar = make("div", "bar");
  const back = make("button", "ghost");
  back.type = "button";
  back.append(icon("back"), "Board");
  back.addEventListener("click", leaveRun);
  const crumbs = make("nav", "crumbs");
  crumbs.setAttribute("aria-label", "Breadcrumb");
  const column = make("a", "mid", run.column);
  column.href = "/#" + slug(run.column);
  column.dataset.link = "";
  crumbs.append(make("span", "sep mid", "/"), column, make("span", "sep mid", "/"));
  crumbs.append(make("span", "here", run.id));
  const near = neighbours(run.id);
  const step = make("div", "step");
  step.append(make("span", "", (near.index + 1) + " of " + near.list.length));
  step.append(stepButton("up", "Previous run (k)", near.before));
  step.append(stepButton("down", "Next run (j)", near.after));
  bar.append(back, crumbs, step);
  return bar;
}

function drawRun() {
  const view = document.getElementById("view-run");
  const run = state.run.run;
  const title = make("div", "run-title");
  const words = make("div");
  const top = make("div", "row");
  top.append(make("span", "key", run.id));
  chips(run, top);
  words.append(top, make("h1", "", run.title));
  title.append(words);
  const main = make("div", "run-main");
  main.append(title);
  const move = drawMove(run);
  if (move) main.append(move);
  main.append(drawStepper(run), drawTabs(run));
  const body = make("div", "run-body");
  body.append(main, drawSide(run));
  view.replaceChildren(drawBar(run), body);
  document.title = run.id + ": " + run.title;
}

async function openRun(id) {
  const view = document.getElementById("view-run");
  const response = await fetch("/api/runs/" + encodeURIComponent(id));
  if (!response.ok) {
    const missing = make("div", "missing");
    missing.append(make("b", "", "No run called " + id), ". ");
    const home = make("a", "", "Back to the board");
    home.href = "/";
    home.dataset.link = "";
    missing.append(home);
    view.replaceChildren(missing);
    return;
  }
  state.run = await response.json();
  drawRun();
}

function leaveRun() {
  if (history.state && history.state.fromBoard) history.back();
  else goTo("/");
}

function goTo(path) {
  const fromBoard = location.pathname === "/" || (history.state && history.state.fromBoard);
  history.pushState({ fromBoard }, "", path);
  render();
}

function render() {
  const path = location.pathname;
  const found = path.match(/^\\/runs\\/([^/]+)$/);
  let view = path === "/inbox" ? "inbox" : "board";
  if (found) view = "run";
  for (const name of ["board", "inbox", "run"]) {
    document.getElementById("view-" + name).hidden = name !== view;
  }
  for (const link of document.querySelectorAll("[data-nav]")) {
    if (link.dataset.nav === view) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (view === "run") {
    openRun(decodeURIComponent(found[1]));
    return;
  }
  state.run = null;
  document.title = view === "inbox" ? "Inbox: Factory" : "Board: Factory";
  const target = location.hash && document.getElementById(location.hash.slice(1));
  if (target) target.scrollIntoView({ block: "nearest", inline: "start" });
}

async function refresh() {
  const [runs, me] = await Promise.all([fetch("/api/runs"), fetch("/api/me")]);
  state.runs = await runs.json();
  state.me = await me.json();
  drawMeter();
  drawLanes();
  drawBoard();
  drawInbox();
  drawWho();
  if (state.run) {
    const fresh = state.runs.find((run) => run.id === state.run.run.id);
    if (fresh && fresh.updatedAt !== state.run.run.updatedAt) openRun(fresh.id);
  }
}

document.addEventListener("click", (event) => {
  const link = event.target.closest("a[data-link], a[data-lane]");
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
  event.preventDefault();
  goTo(link.getAttribute("href"));
});
document.addEventListener("keydown", (event) => {
  const typing = event.target.closest("textarea, input");
  if (typing || event.metaKey || event.ctrlKey || event.altKey || !state.run) return;
  const near = neighbours(state.run.run.id);
  if (event.key === "Escape") leaveRun();
  if (event.key === "j" && near.after) goTo("/runs/" + encodeURIComponent(near.after.id));
  if (event.key === "k" && near.before) goTo("/runs/" + encodeURIComponent(near.before.id));
});
document.getElementById("mine").addEventListener("click", (event) => {
  state.mine = !state.mine;
  event.currentTarget.setAttribute("aria-pressed", String(state.mine));
  drawBoard();
});
window.addEventListener("popstate", render);
refresh().then(render);
setInterval(refresh, 3000);
`;
