// The factory board page: one HTML string with its own CSS and script, so it needs no build step.
// It uses the agentic-ai-teammates tokens and Inter, laid out like the iLinear app beside it.
// Yellow means one thing on this page: a human must act.
import { BOARD_SCRIPT } from "./board-script";

export function boardPage(columns: readonly string[], files: readonly string[]): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Factory</title>
<style>${STYLE}</style>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<div class="shell">
  <aside class="side" aria-label="Factory">
    <a class="brand" href="/" data-link>
      <span class="mark" aria-hidden="true">KF</span>KaaS factory</a>
    <nav class="nav" aria-label="Views">
      <a href="/" data-link data-nav="board">Board</a>
      <a href="/inbox" data-link data-nav="inbox">
        Inbox <span class="count" id="inbox-count"></span>
      </a>
    </nav>
    <p class="nav-head" id="lanes-head">Stages</p>
    <nav class="lanes" id="lanes" aria-labelledby="lanes-head"></nav>
    <div class="who" id="who" role="status"></div>
  </aside>
  <main id="main" class="main" tabindex="-1">
    <section id="view-board" class="view" aria-labelledby="board-title">
      <header class="page-head">
        <h1 id="board-title">Board</h1>
        <span class="sub" id="board-count"></span>
        <button type="button" class="toggle" id="mine" aria-pressed="false">
          Only what needs me
        </button>
        <dl class="meter" id="meter"></dl>
      </header>
      <div id="board" class="board"></div>
    </section>
    <section id="view-inbox" class="view" aria-labelledby="inbox-title" hidden>
      <header class="page-head">
        <h1 id="inbox-title">Inbox</h1>
        <span class="sub" id="inbox-sub"></span>
      </header>
      <div id="inbox" class="inbox"></div>
    </section>
    <section id="view-run" class="view run" aria-live="polite" hidden></section>
  </main>
</div>
<script>
const COLUMNS = ${JSON.stringify(columns)};
const FILES = ${JSON.stringify(files)};
${BOARD_SCRIPT}
</script>
</body>
</html>
`;
}

const STYLE = `
@font-face { font-family: "Inter Variable"; src: url(/font.woff2) format("woff2");
  font-weight: 100 900; font-display: swap; }
:root {
  --bg: #fafafa; --fg: #151515; --card: #ffffff; --soft: #5c5c5c; --faint: #8a8a8a;
  --line: #dfdfdf; --line-soft: #ebebeb; --frame: #f3f3f3; --frame-deep: #e7e7e7;
  --accent: #faff69; --accent-edge: #c9cf2a; --accent-wash: #fdfee0;
  --pass: #008138; --pass-bg: #e6f4ec; --wait: #b75000; --wait-bg: #fcefe3;
  --fail: #bf000f; --fail-bg: #fdeaec; --info: #257de0;
  --font: "Inter Variable", -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
  font-family: var(--font); font-size: 13px; line-height: 1.45; color: var(--fg);
  font-feature-settings: "cv11", "ss01"; -webkit-font-smoothing: antialiased;
}
* { box-sizing: border-box; }
[hidden] { display: none !important; }
html, body { margin: 0; background: var(--frame); height: 100%; }
h1, h2, h3, p { margin: 0; }
a { color: inherit; text-decoration: none; }
button, textarea { font: inherit; color: inherit; }
button { cursor: pointer; }
:focus-visible { outline: 2px solid var(--info); outline-offset: 2px; }
.skip { position: absolute; left: -999px; }
.skip:focus { left: 12px; top: 12px; background: var(--card); padding: 6px 10px; z-index: 9; }
.shell { display: grid; grid-template-columns: 216px minmax(0, 1fr); height: 100vh; }
.side { display: flex; flex-direction: column; gap: 4px; padding: 14px 10px; min-height: 0; }
.brand { display: flex; align-items: center; gap: 9px; padding: 4px 8px 14px;
  font-weight: 650; font-size: 14px; letter-spacing: -.01em; }
.mark { display: inline-grid; place-items: center; width: 22px; height: 22px;
  border-radius: 6px; background: var(--fg); color: var(--accent);
  font-size: 10.5px; font-weight: 750; letter-spacing: -.02em; }
.nav, .lanes { display: flex; flex-direction: column; gap: 1px; }
.nav a, .lanes a { display: flex; align-items: center; gap: 8px; padding: 6px 10px;
  border-radius: 6px; color: var(--soft); font-weight: 500; }
.nav a:hover, .lanes a:hover { background: var(--frame-deep); color: var(--fg); }
.nav a[aria-current="page"] { background: var(--frame-deep); color: var(--fg); font-weight: 600; }
.count { margin-left: auto; min-width: 20px; padding: 0 6px; border-radius: 10px;
  background: var(--accent); border: 1px solid var(--accent-edge); color: var(--fg);
  font-size: 11px; font-weight: 600; text-align: center; font-variant-numeric: tabular-nums; }
.count:empty { display: none; }
.nav-head { margin: 18px 10px 4px; font-size: 12px; color: var(--faint); font-weight: 500; }
.lanes a { font-size: 12.5px; padding: 4px 10px; }
.lanes .n { margin-left: auto; color: var(--faint); font-variant-numeric: tabular-nums; }
.who { margin-top: auto; padding: 10px; font-size: 12px; color: var(--soft); line-height: 1.4;
  display: flex; align-items: center; gap: 8px; }
.who b { color: var(--fg); font-weight: 600; }
.avatar { width: 22px; height: 22px; border-radius: 50%; background: var(--fg); color: var(--card);
  display: grid; place-items: center; font-size: 10px; font-weight: 650; flex: none; }
.main { background: var(--bg); border-left: 1px solid var(--line); min-width: 0; min-height: 0;
  overflow: auto; outline: none; }
.page-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
  padding: 16px 24px 12px; position: sticky; left: 0; }
.page-head h1 { font-size: 18px; font-weight: 650; letter-spacing: -.015em; }
.sub { color: var(--soft); font-variant-numeric: tabular-nums; }
.toggle { margin-left: 8px; border: 1px solid var(--line); background: var(--card);
  border-radius: 6px; padding: 4px 10px; color: var(--soft); font-size: 12.5px; }
.toggle[aria-pressed="true"] { background: var(--accent); border-color: var(--accent-edge);
  color: var(--fg); font-weight: 600; }
.meter { margin: 0 0 0 auto; display: flex; border: 1px solid var(--line); border-radius: 8px;
  background: var(--card); overflow: hidden; }
.meter div { padding: 5px 14px; border-left: 1px solid var(--line-soft); }
.meter div:first-child { border-left: 0; }
.meter dt { font-size: 11px; color: var(--soft); }
.meter dd { margin: 0; font-size: 15px; font-weight: 650; font-variant-numeric: tabular-nums; }
.board { display: flex; gap: 10px; padding: 4px 24px 28px; align-items: flex-start;
  min-height: calc(100% - 70px); }
.column { flex: 0 0 292px; background: var(--frame); border: 1px solid var(--line-soft);
  border-radius: 10px; padding: 6px; display: flex; flex-direction: column; gap: 6px; }
.column h2 { display: flex; align-items: center; gap: 8px; padding: 6px 6px 4px;
  font-size: 13px; font-weight: 600; white-space: nowrap; }
.column h2 .n { color: var(--faint); font-weight: 500; font-variant-numeric: tabular-nums; }
.column.gate h2 .human { margin-left: auto; font-size: 11px; font-weight: 600; color: var(--fg);
  background: var(--accent); border: 1px solid var(--accent-edge); border-radius: 4px;
  padding: 0 6px; }
.empty-stages { flex: 0 0 196px; padding: 6px; border-radius: 10px;
  border: 1px solid var(--line-soft); background: var(--frame); }
.empty-stages h2 { padding: 6px 6px 8px; font-size: 13px; font-weight: 600; color: var(--soft); }
.empty-stages ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.empty-stages li { display: flex; align-items: center; gap: 8px; padding: 6px; border-radius: 6px;
  font-size: 12.5px; color: var(--soft); }
.empty-stages li + li { border-top: 1px solid var(--line-soft); }
.empty-stages li:target { background: var(--card); color: var(--fg); }
.empty-stages .n { margin-left: auto; color: var(--faint); font-variant-numeric: tabular-nums; }
.dot { width: 8px; height: 8px; border-radius: 50%; background: var(--faint); flex: none; }
.dot.c-triage, .dot.c-verifying { background: var(--info); }
.dot.c-building { background: var(--fg); }
.dot.c-plan-approval, .dot.c-needs-you { background: var(--wait); }
.dot.c-pr-open, .dot.c-approved { background: var(--pass); }
.card { display: flex; flex-direction: column; gap: 7px; background: var(--card);
  border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px 9px;
  box-shadow: 0 1px 0 rgb(0 0 0 / .03); position: relative; }
.card:hover { border-color: #c4c4c4; }
.card.ask { box-shadow: inset 3px 0 0 var(--accent-edge); }
.row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.key { font-size: 12px; color: var(--soft); font-variant-numeric: tabular-nums; font-weight: 500; }
.chip { font-size: 11px; line-height: 18px; padding: 0 7px; border-radius: 9px;
  border: 1px solid var(--line); color: var(--soft); background: var(--card); }
.chip.risk-high { border-color: #f1b8bd; color: var(--fail); background: var(--fail-bg); }
.chip.risk-medium { border-color: #efcfae; color: var(--wait); background: var(--wait-bg); }
.chip.end { margin-left: auto; }
.card .title { font-weight: 560; font-size: 13.5px; line-height: 1.35; display: -webkit-box;
  -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.pipe { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 3px; }
.pipe i { height: 4px; border-radius: 2px; background: var(--line-soft); }
.pipe i.done { background: var(--pass); }
.pipe i.refused { background: var(--fail); }
.pipe i.now { background: var(--fg); }
.pipe i.gate.now { background: var(--accent-edge); }
.say { font-size: 12.5px; line-height: 1.4; }
.say.pass { color: var(--pass); }
.say.fail { color: var(--fail); }
.say.ask { color: var(--fg); font-weight: 500; }
.foot { display: flex; align-items: center; gap: 10px; font-size: 12px; color: var(--soft);
  font-variant-numeric: tabular-nums; }
.foot .end { margin-left: auto; }
.spin { width: 10px; height: 10px; border: 2px solid var(--line); border-top-color: var(--fg);
  border-radius: 50%; animation: turn 1s linear infinite; flex: none; }
@keyframes turn { to { transform: rotate(1turn); } }
.cover { position: absolute; inset: 0; border-radius: 8px; }
.inbox { max-width: 860px; padding: 4px 24px 32px; display: grid; gap: 8px; }
.item { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 16px;
  align-items: center; background: var(--card); border: 1px solid var(--line);
  border-radius: 8px; padding: 12px 14px; box-shadow: inset 3px 0 0 var(--accent-edge); }
.item .row { grid-column: 1; }
.item .need { grid-column: 1; color: var(--soft); }
.item .open { grid-row: 1 / span 2; grid-column: 2; }
.calm { padding: 40px 24px; text-align: center; color: var(--soft); border: 1px dashed var(--line);
  border-radius: 10px; background: var(--card); }
.calm b { display: block; color: var(--fg); font-size: 14px; margin-bottom: 4px; }
.button { display: inline-flex; align-items: center; gap: 6px; border-radius: 6px;
  padding: 6px 12px; font-weight: 550; font-size: 13px; border: 1px solid var(--line);
  background: var(--card); white-space: nowrap; }
.button:hover { border-color: #c4c4c4; }
.button.go { background: var(--accent); border-color: var(--accent-edge); }
.button.go:hover { border-color: #a9ae17; }
.button[disabled] { opacity: .55; cursor: progress; }
.icon { width: 16px; height: 16px; flex: none; }
.run { display: flex; flex-direction: column; min-height: 100%; }
.bar { display: flex; align-items: center; gap: 8px; height: 46px; padding: 0 20px;
  border-bottom: 1px solid var(--line); background: var(--card); position: sticky; top: 0;
  z-index: 2; }
.crumbs { display: flex; align-items: center; gap: 6px; color: var(--soft); min-width: 0; }
.crumbs a:hover { color: var(--fg); }
.crumbs .here { color: var(--fg); font-weight: 600; }
.crumbs .sep { color: var(--faint); }
.step { margin-left: auto; display: flex; align-items: center; gap: 4px; color: var(--soft);
  font-variant-numeric: tabular-nums; }
.square { width: 28px; height: 28px; display: grid; place-items: center; border-radius: 6px;
  border: 1px solid var(--line); background: var(--card); }
.square[disabled] { opacity: .4; cursor: default; }
.ghost { border: 0; background: none; display: inline-flex; align-items: center; gap: 4px;
  padding: 4px 6px; border-radius: 6px; color: var(--soft); font-weight: 500; }
.ghost:hover { background: var(--frame); color: var(--fg); }
.run-body { display: grid; grid-template-columns: minmax(0, 1fr) 300px; flex: 1; }
.run-main { padding: 22px 28px 40px; min-width: 0; }
.run-side { border-left: 1px solid var(--line); background: var(--card); padding: 18px 18px 32px; }
.run-title { display: flex; align-items: flex-start; gap: 16px; }
.run-title h1 { font-size: 22px; font-weight: 650; letter-spacing: -.02em; line-height: 1.25;
  max-width: 34ch; }
.run-title .row { margin-bottom: 6px; }
.decide { margin-left: auto; display: flex; gap: 8px; flex: none; }
.move { margin-top: 18px; border: 1px solid var(--accent-edge); background: var(--accent-wash);
  border-radius: 10px; padding: 14px 16px; display: grid; gap: 10px; }
.move h2 { font-size: 14px; font-weight: 650; }
.move p { color: #3d3d3d; max-width: 68ch; }
.move label { font-weight: 550; font-size: 12.5px; }
.move textarea { width: 100%; min-height: 72px; border: 1px solid var(--line); border-radius: 6px;
  padding: 8px 10px; resize: vertical; background: var(--card); }
.move .buttons { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.said { font-size: 12.5px; color: var(--soft); }
.said:empty { display: none; }
.stepper { margin: 22px 0 6px; display: flex; gap: 0; overflow-x: auto; padding-bottom: 4px; }
.stepper li { list-style: none; flex: 1 0 92px; position: relative; padding-top: 22px;
  font-size: 12px; color: var(--soft); }
.stepper li::before { content: ""; position: absolute; top: 7px; left: 0; right: 0; height: 2px;
  background: var(--line); }
.stepper li.done::before { background: var(--pass); }
.stepper .node { position: absolute; top: 0; left: 0; width: 16px; height: 16px;
  border-radius: 50%; background: var(--card); border: 2px solid var(--line); z-index: 1; }
.stepper li.done .node { background: var(--pass); border-color: var(--pass); }
.stepper li.refused .node { background: var(--fail); border-color: var(--fail); }
.stepper li.now .node { border-color: var(--fg); box-shadow: 0 0 0 3px var(--frame-deep); }
.stepper li.gate.now .node { background: var(--accent); border-color: var(--accent-edge);
  box-shadow: 0 0 0 3px var(--accent-wash); }
.stepper b { display: block; color: var(--fg); font-weight: 550; font-size: 12.5px; }
.stepper li.todo b { color: var(--faint); font-weight: 500; }
.tabs { margin-top: 22px; display: flex; gap: 2px; border-bottom: 1px solid var(--line);
  overflow-x: auto; }
.tabs button { border: 0; background: none; padding: 8px 10px; color: var(--soft);
  border-bottom: 2px solid transparent; margin-bottom: -1px; font-weight: 500;
  white-space: nowrap; }
.tabs button:hover { color: var(--fg); }
.tabs button[aria-selected="true"] { color: var(--fg); border-bottom-color: var(--fg);
  font-weight: 600; }
.tabs .tally { color: var(--faint); font-weight: 500; margin-left: 4px; }
.pane { padding-top: 18px; }
.loading { color: var(--faint); }
.doc { max-width: 76ch; font-size: 13.5px; line-height: 1.6; }
.doc h1 { font-size: 17px; margin: 0 0 10px; letter-spacing: -.01em; }
.doc h2 { font-size: 14.5px; margin: 22px 0 6px; }
.doc h3 { font-size: 13.5px; margin: 16px 0 4px; }
.doc p { margin: 0 0 10px; }
.doc ul, .doc ol { margin: 0 0 10px; padding-left: 20px; }
.doc li { margin: 3px 0; }
.doc code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px;
  background: var(--frame); border-radius: 4px; padding: 1px 4px; }
.doc pre { background: var(--frame); border-radius: 8px; padding: 10px 12px; overflow: auto;
  font-size: 12px; line-height: 1.5; }
.doc pre code { background: none; padding: 0; }
.doc table { border-collapse: collapse; margin: 0 0 12px; font-size: 12.5px; }
.doc th, .doc td { border: 1px solid var(--line); padding: 5px 9px; text-align: left;
  vertical-align: top; }
.doc th { background: var(--frame); font-weight: 600; }
.files { border: 1px solid var(--line); border-radius: 8px; background: var(--card);
  margin-bottom: 14px; overflow: hidden; }
.files summary, .files .fhead { display: flex; align-items: center; gap: 10px; padding: 8px 12px;
  background: var(--frame); cursor: pointer; font-size: 12.5px; font-weight: 550; }
.files .path { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; min-width: 0;
  overflow-wrap: anywhere; }
.plus { color: var(--pass); font-variant-numeric: tabular-nums; }
.minus { color: var(--fail); font-variant-numeric: tabular-nums; }
.files .end { margin-left: auto; display: flex; gap: 8px; }
.code { margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px;
  line-height: 1.55; overflow-x: auto; }
.code span { display: block; padding: 0 12px; white-space: pre; min-height: 1.55em; }
.code .add { background: #e9f6ee; }
.code .del { background: #fdeeee; }
.code .hunk { background: #eef4fc; color: #3a5f8f; }
.diffsum { color: var(--soft); margin-bottom: 12px; }
.gates { display: grid; gap: 8px; margin-bottom: 16px; }
.gaterow { display: grid; grid-template-columns: 22px 140px minmax(0, 1fr); gap: 10px;
  align-items: start; padding: 10px 12px; border: 1px solid var(--line); border-radius: 8px;
  background: var(--card); }
.gaterow b { font-weight: 600; }
.gaterow .detail { color: var(--soft); white-space: pre-wrap; overflow-wrap: anywhere; }
.mark-pass { color: var(--pass); }
.mark-fail { color: var(--fail); }
details.raw summary { cursor: pointer; color: var(--soft); margin-bottom: 8px; }
details.raw pre { background: var(--frame); border-radius: 8px; padding: 10px 12px;
  font-size: 12px; white-space: pre-wrap; overflow-wrap: anywhere;
  max-height: 420px; overflow: auto; }
.judge { margin-top: 18px; border: 1px solid var(--line); border-radius: 10px; padding: 14px 16px;
  background: var(--card); max-width: 76ch; }
.judge h3 { font-size: 13.5px; display: flex; gap: 10px; align-items: baseline; }
.judge .score { font-size: 20px; font-weight: 700; font-variant-numeric: tabular-nums; }
.judge p.note { color: var(--soft); margin: 4px 0 8px; }
.judge ul { margin: 0; padding-left: 18px; line-height: 1.55; }
.props { display: grid; grid-template-columns: 92px minmax(0, 1fr); gap: 9px 10px; margin: 0;
  font-size: 12.5px; }
.props dt { color: var(--soft); }
.props dd { margin: 0; display: flex; align-items: center; gap: 6px; flex-wrap: wrap;
  font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.side-h { font-size: 12px; font-weight: 600; color: var(--soft); margin: 22px 0 10px; }
.costs { width: 100%; border-collapse: collapse; font-size: 12.5px;
  font-variant-numeric: tabular-nums; }
.costs th { text-align: left; color: var(--soft); font-weight: 500; padding: 0 0 6px; }
.costs td { padding: 5px 0; border-top: 1px solid var(--line-soft); }
.costs th + th, .costs td + td { text-align: right; }
.costs tr.total td { font-weight: 650; }
ol.time { list-style: none; margin: 0; padding: 0; }
ol.time li { display: grid; grid-template-columns: 12px minmax(0, 1fr); gap: 10px;
  padding: 0 0 12px; position: relative; font-size: 12.5px; }
ol.time li::before { content: ""; position: absolute; left: 3.5px; top: 14px; bottom: 0;
  width: 1px; background: var(--line); }
ol.time li:last-child::before { display: none; }
ol.time .dot { margin-top: 5px; }
.dot.done { background: var(--pass); }
.dot.refused { background: var(--fail); }
.dot.now { background: var(--card); box-shadow: inset 0 0 0 2px var(--fg); }
.dot.signed { background: var(--accent); box-shadow: inset 0 0 0 1px var(--accent-edge); }
ol.time time { display: block; color: var(--faint); font-size: 11.5px; }
.missing { color: var(--soft); padding: 40px 28px; }
@media (prefers-reduced-motion: reduce) { .spin { animation: none; } }
@media (max-width: 900px) {
  .run-body { grid-template-columns: minmax(0, 1fr); }
  .run-side { border-left: 0; border-top: 1px solid var(--line); }
}
@media (max-width: 680px) {
  .shell { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr);
    height: 100vh; }
  .side { flex-direction: row; align-items: center; padding: 8px 12px; gap: 8px;
    border-bottom: 1px solid var(--line); }
  .brand { padding: 0 6px 0 0; }
  .nav { flex-direction: row; }
  .nav-head, .lanes, .who { display: none; }
  .main { border-left: 0; }
  .page-head { padding: 14px 14px 10px; }
  .meter { margin: 4px 0 0; width: 100%; }
  .meter div { flex: 1; padding: 5px 10px; }
  .toggle { margin-left: auto; }
  .board { padding: 4px 14px 20px; scroll-snap-type: x mandatory; scroll-padding-inline: 14px;
    overflow-x: auto; }
  .column { flex-basis: 84vw; scroll-snap-align: start; }
  .empty-stages { flex: 0 0 84vw; scroll-snap-align: start; }
  .inbox { padding: 4px 14px 24px; }
  .bar { padding: 0 12px; }
  .crumbs .mid { display: none; }
  .run-main { padding: 18px 16px 28px; }
  .run-title { flex-direction: column; gap: 12px; }
  .decide { margin-left: 0; }
  .gaterow { grid-template-columns: 22px minmax(0, 1fr); }
  .gaterow .detail { grid-column: 2; }
}
`;
