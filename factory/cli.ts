// bin/factory: the factory's one command.
//
//   bin/factory run <ID> [--replay] [--finished] [--approve plan|merge]
//                        [--open-pr] [--fresh] [--offline] [--check-merge]
//   bin/factory steer <ID> "<hint>"
//   bin/factory board [--port 4100]
//   bin/factory risk [paths...] [--base <ref>] [--claimed <tier>]
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { canRunLive } from "../config/claude-code";
import { createBoard } from "./board";
import { isMissing, loadFactory, loadGovernance, REPLAYS } from "./config";
import { liveExecutor, replayExecutor } from "./executors";
import { lineCounts } from "./git";
import { RECORDINGS } from "./recordings";
import { raise, rateChange } from "./risk";
import { approveMerge, checkMerge, type RunEnd, type RunOptions, runTicket, steer } from "./run";
import { type HumanGate, parseRunState, TIERS, type Tier } from "./schema";
import { BASE_TAG, makeWorkCopy } from "./workcopy";

const args = process.argv.slice(2);
const command = args[0];

function flag(name: string): string | undefined {
  const index = args.indexOf(name);
  return index === -1 ? undefined : args[index + 1];
}

const has = (name: string) => args.includes(name);
const VALUE_FLAGS = new Set(["--approve", "--port", "--base", "--claimed", "--root"]);
const positional = args
  .slice(1)
  .filter(
    (argument, index, list) =>
      !argument.startsWith("--") && !VALUE_FLAGS.has(list[index - 1] ?? ""),
  );
const root = flag("--root") ?? join(import.meta.dir, "..");

function approvals(): HumanGate[] {
  const asked = flag("--approve");
  if (asked === "plan") return ["plan-approval"];
  if (asked === "merge") return ["merge-approval"];
  return [];
}

// Approvals a human gave in the recorded run carry into its replay.
function recordedApprovals(id: string): HumanGate[] {
  const path = join(root, RECORDINGS, id, "state.json");
  if (!existsSync(path)) return [];
  const parsed = parseRunState(JSON.parse(readFileSync(path, "utf8")));
  if (!parsed.ok) return [];
  return parsed.value.approvals.map((approval) => approval.gate);
}

// WIP limit: no new run while the open factory PRs are at maxOpenFactoryPRs.
function wipRefusal(limit: number): string | null {
  if (has("--offline")) {
    console.log("WIP limit not checked: --offline, so gh was not asked for open factory PRs");
    return null;
  }
  const listed = Bun.spawnSync([
    "gh",
    "pr",
    "list",
    "--label",
    "factory",
    "--state",
    "open",
    "--json",
    "number",
  ]);
  if (listed.exitCode !== 0) {
    return "could not count open factory PRs with gh (run gh auth login, or add --offline)";
  }
  const open = (JSON.parse(listed.stdout.toString()) as unknown[]).length;
  if (open >= limit)
    return `${open} factory PRs are open and the limit is ${limit}: finish one first`;
  return null;
}

function finish(end: RunEnd): never {
  console.log(end.line);
  process.exit(end.code);
}

type Setup = { options: RunOptions; cleanup: () => void } | { stopped: string };

function replaySetup(id: string, finished: boolean): Setup {
  const overlay = join(root, "finished", "factory");
  if (finished && !existsSync(join(overlay, ".ai-sdlc", "workflows.json"))) {
    return { stopped: "stopped at blueprint: no finished/factory/.ai-sdlc/workflows.json" };
  }
  if (!finished) {
    const loaded = loadFactory(root, id);
    if (isMissing(loaded)) return { stopped: `stopped at ${loaded.stage}: ${loaded.why}` };
  }
  if (has("--open-pr")) return { stopped: "stopped at pr: a replay never opens a real PR" };
  const workDir = makeWorkCopy(root, id, finished ? overlay : undefined);
  const gates = [...approvals(), ...recordedApprovals(id)];
  const options: RunOptions = {
    id,
    configRoot: finished ? workDir : root,
    runsRoot: root,
    runsFolder: REPLAYS,
    workDir,
    base: BASE_TAG,
    mode: "replay",
    executor: replayExecutor(join(root, RECORDINGS)),
    approve: gates,
    fresh: true,
  };
  return { options, cleanup: () => rmSync(workDir, { recursive: true, force: true }) };
}

function liveSetup(id: string): Setup {
  const loaded = loadFactory(root, id);
  if (isMissing(loaded)) return { stopped: `stopped at ${loaded.stage}: ${loaded.why}` };
  if (!loaded.ok) return { stopped: `stopped at blueprint: ${loaded.why}` };
  const status = canRunLive();
  const first = loaded.value.workflow.stages[0].id;
  if (!status.live)
    return { stopped: `stopped at ${first}: cannot run claude here (${status.why}); add --replay` };
  const refusal = wipRefusal(loaded.value.governance.maxOpenFactoryPRs);
  if (refusal) return { stopped: `stopped at ${first}: ${refusal}` };
  const options: RunOptions = {
    id,
    configRoot: root,
    runsRoot: root,
    workDir: root,
    base: loaded.value.governance.baseBranch,
    mode: "live",
    executor: liveExecutor,
    approve: approvals(),
    openPr: has("--open-pr"),
    fresh: has("--fresh"),
  };
  return { options, cleanup: () => {} };
}

async function runCommandLine(): Promise<never> {
  const id = positional[0];
  if (!id)
    finish({
      line: "Give a ticket id, for example: bun run factory ILI-107",
      state: null,
      code: 2,
    });
  const replay = has("--replay") || has("--finished");
  const setup = replay ? replaySetup(id, has("--finished")) : liveSetup(id);
  if ("stopped" in setup) finish({ line: setup.stopped, state: null, code: 1 });
  // finish() exits the process, and an exit skips a finally block. So clean up first, then finish.
  let end: RunEnd;
  try {
    const merging = approvals().includes("merge-approval") && !replay;
    if (has("--check-merge")) end = checkMerge(setup.options);
    else end = merging ? approveMerge(setup.options) : await runTicket(setup.options);
  } finally {
    setup.cleanup();
  }
  finish(end);
}

function riskCommandLine(): never {
  const governance = loadGovernance(root);
  if (!governance.ok) {
    const missing = governance.why.startsWith("no ");
    console.log(missing ? "no .ai-sdlc/governance.json yet" : governance.why);
    process.exit(1);
  }
  const base = flag("--base") ?? governance.value.baseBranch;
  const fromGit = positional.length === 0;
  const files = fromGit
    ? lineCounts(root, base)
    : positional.map((path) => ({ path, added: 0, removed: 0 }));
  const rating = rateChange(files, governance.value);
  for (const file of rating.files) console.log(`  ${file.tier.padEnd(9)} ${file.path}`);
  for (const reason of rating.reasons) console.log(`  why: ${reason}`);
  const claimed = flag("--claimed") as Tier | undefined;
  if (claimed && !TIERS.includes(claimed)) {
    console.log(`--claimed must be one of ${TIERS.join(", ")}`);
    process.exit(2);
  }
  console.log(raise(rating.tier, claimed));
  process.exit(0);
}

function boardCommandLine(): void {
  const port = Number(flag("--port") ?? 4100);
  const board = createBoard(root);
  Bun.serve({ port, fetch: board.fetch });
  console.log(`board: http://localhost:${port} (reads ${join(root, ".ai-sdlc", "runs")})`);
}

function steerCommandLine(): never {
  const [id, hint] = positional;
  if (!id || !hint) {
    console.log(
      'Give a ticket id and a hint, for example: bin/factory steer ILI-107 "use the board filter"',
    );
    process.exit(2);
  }
  console.log(steer(root, id, hint));
  process.exit(0);
}

const USAGE =
  "Use: bin/factory run <ID> [--replay] | steer <ID> <hint> | board [--port N] | risk [paths]";

if (command === "run") await runCommandLine();
else if (command === "risk") riskCommandLine();
else if (command === "board") boardCommandLine();
else if (command === "steer") steerCommandLine();
else {
  console.log(USAGE);
  process.exit(command ? 2 : 0);
}
