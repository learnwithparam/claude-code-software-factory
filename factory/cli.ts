// bin/factory: the factory's one command.
//
//   bin/factory run <ID> [--replay] [--finished] [--approve plan|merge]
//                        [--open-pr] [--fresh] [--offline] [--check-merge]
//   bin/factory triage <ID> [--replay]      only the triage stage
//   bin/factory verify <ID> [--base <ref>]  the gates for the ticket's change type
//   bin/factory seed [--db <file>]          a fresh demo database
//   bin/factory steer <ID> "<hint>"
//   bin/factory board [--port 8822]
//   bin/factory risk [paths...] [--base <ref>] [--claimed <tier>]

import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { canRunLive } from "../config/claude-code";
import { openDb, seed } from "../services/api/src/db";
import { createBoard } from "./board";
import { isMissing, loadFactory, loadGovernance, REPLAYS, RUNS } from "./config";
import { liveExecutor, replayExecutor } from "./executors";
import { lineCounts } from "./git";
import { askJudge } from "./judge";
import { RECORDINGS } from "./recordings";
import { raise, rateChange } from "./risk";
import { approveMerge, checkMerge, type RunEnd, type RunOptions, runTicket, steer } from "./run";
import { type HumanGate, parseRunState, TIERS, type Tier } from "./schema";
import { wipRefusal } from "./wip";
import { BASE_TAG, makeWorkCopy } from "./workcopy";

const args = process.argv.slice(2);
const command = args[0];

function flag(name: string): string | undefined {
  const index = args.indexOf(name);
  return index === -1 ? undefined : args[index + 1];
}

const has = (name: string) => args.includes(name);
const VALUE_FLAGS = new Set(["--approve", "--port", "--base", "--claimed", "--root", "--db"]);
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
    judge: () => {
      const saved = join(root, RECORDINGS, id, "judge.json");
      return existsSync(saved) ? readFileSync(saved, "utf8") : null;
    },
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
  const refusal = wipRefusal({
    limit: loaded.value.governance.maxOpenFactoryPRs,
    offline: has("--offline"),
    runsDir: join(root, RUNS),
  });
  if (refusal) return { stopped: `stopped at ${first}: ${refusal}` };
  const options: RunOptions = {
    id,
    configRoot: root,
    runsRoot: root,
    workDir: root,
    base: loaded.value.governance.baseBranch,
    mode: "live",
    executor: liveExecutor,
    judge: (spec, shown) => askJudge(spec, shown, root),
    approve: approvals(),
    openPr: has("--open-pr"),
    fresh: has("--fresh"),
  };
  return { options, cleanup: () => {} };
}

async function runCommandLine(stopAfter?: string): Promise<never> {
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
  setup.options.stopAfter = stopAfter;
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

// The gates for one ticket, picked by the change type its backlog file names.
function verifyCommandLine(): never {
  const id = positional[0];
  if (!id) {
    console.log("Give a ticket id, for example: bin/factory verify ILI-102");
    process.exit(2);
  }
  const loaded = loadFactory(root, id);
  if (isMissing(loaded) || !loaded.ok) {
    console.log(`stopped at verify: ${loaded.why}`);
    process.exit(1);
  }
  const type = loaded.value.ticket.type;
  const script = join(root, "verify", `${type}.sh`);
  if (!existsSync(script)) {
    console.log(`stopped at verify: no verify/${type}.sh for a ${type} ticket`);
    process.exit(1);
  }
  const base = flag("--base") ?? loaded.value.governance.baseBranch;
  const result = Bun.spawnSync(["bash", script, id], {
    cwd: root,
    env: { ...process.env, VERIFY_BASE: base },
    stdout: "inherit",
    stderr: "inherit",
  });
  process.exit(result.exitCode);
}

// A fresh demo database: the old file is removed, then the tables and demo rows are made again.
function seedCommandLine(): never {
  const path = flag("--db") ?? join(root, "ilinear.sqlite");
  for (const suffix of ["", "-wal", "-shm"]) rmSync(`${path}${suffix}`, { force: true });
  const db = openDb(path);
  seed(db);
  const row = db.query("SELECT COUNT(*) AS total FROM issues").get() as { total: number };
  db.close();
  console.log(`seeded ${path}: ${row.total} issues`);
  process.exit(0);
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

// The name an approval is saved under: the git user of this checkout.
function approverName(): string {
  const result = Bun.spawnSync(["git", "config", "user.name"], { cwd: root });
  return result.stdout.toString().trim() || "a signed-in human";
}

// Approve merge from the board: the same live setup and checks as --approve merge.
function mergeFromBoard(id: string): { line: string; code: number } {
  const setup = liveSetup(id);
  if ("stopped" in setup) return { line: setup.stopped, code: 1 };
  const end = approveMerge(setup.options);
  return { line: end.line, code: end.code };
}

function boardCommandLine(): void {
  const port = Number(flag("--port") ?? 8822);
  // A fresh token each start. Only the person who sees this terminal can sign in and approve.
  const token = randomBytes(18).toString("hex");
  const board = createBoard(root, { token, approver: approverName(), merge: mergeFromBoard });
  Bun.serve({ port, fetch: board.fetch });
  console.log(`board: http://localhost:${port} (reads ${join(root, ".ai-sdlc", "runs")})`);
  console.log(`sign in to approve: http://localhost:${port}/signin?token=${token}`);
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
  "Use: bin/factory run <ID> [--replay] | triage <ID> | verify <ID> | seed\n" +
  "     | steer <ID> <hint> | board [--port N] | risk [paths]";

if (command === "run") await runCommandLine();
else if (command === "triage") await runCommandLine("triage");
else if (command === "verify") verifyCommandLine();
else if (command === "seed") seedCommandLine();
else if (command === "risk") riskCommandLine();
else if (command === "board") boardCommandLine();
else if (command === "steer") steerCommandLine();
else {
  console.log(USAGE);
  process.exit(command ? 2 : 0);
}
