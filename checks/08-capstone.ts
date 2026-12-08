// Checkpoint 08, Capstone Sprint from Issue to PR: a real factory run of ILI-107 is saved, one
// fresh session per agent stage. Its replay reaches draft_pr on GREEN gates, with a PR body that
// passes its check. A human approved the plan before code. The assignment check works.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { checkRecording, hashListed, readManifest } from "../factory/recordings";
import { ROOT } from "../scripts/structure";
import { type Rule, read, readJson, run, runMainTest } from "./lib/rule";
import { events, toolCalls, toolResults } from "./lib/transcript";

const ID = "ILI-107";
const SAVED = `finished/recordings/${ID}`;
const RATCHET = "ILI-107r";

type Workflow = { stages?: { id: string; kind?: string }[] };
type History = { stage: string; at: string }[];
type State = { approvals?: { gate: string; at: string }[]; history?: History };
type Evidence = { status?: string; gates?: string[] };

function agentStages(dir: string): string[] {
  const stages = readJson<Workflow>(dir, ".ai-sdlc/workflows.json")?.stages ?? [];
  return stages.filter((stage) => (stage.kind ?? "agent") === "agent").map((stage) => stage.id);
}

// The replay runs once per tree; the later rules read what it left behind.
const replays = new Map<string, { code: number; last: string }>();
function replay(dir: string): { code: number; last: string } {
  const done = replays.get(dir);
  if (done) return done;
  const result = run(dir, ["bun", "bin/factory", "run", ID, "--replay"]);
  const lines = result.output.trim().split("\n");
  const outcome = { code: result.code, last: lines.at(-1) ?? "" };
  replays.set(dir, outcome);
  return outcome;
}

// The reviewer called Read on change.diff and got its text back.
export function readTheDiff(stream: string): boolean {
  const list = events(stream);
  const results = toolResults(list);
  return toolCalls(list).some((call) => {
    const path = String(call.input.file_path ?? "");
    const result = results.get(call.id);
    return call.name === "Read" && path.endsWith("/change.diff") && result && !result.isError;
  });
}

const runFolder = (dir: string) => join(dir, ".ai-sdlc/replays", ID);

function readRunFile(dir: string, file: string): string {
  const path = join(runFolder(dir), file);
  return existsSync(path) ? readFileSync(path, "utf8") : "";
}

export const rules: Rule[] = [
  {
    says: `${SAVED} holds a real run of every agent stage, each in its own fresh session`,
    kind: "presence",
    test: (dir) => {
      const stages = agentStages(dir);
      const sessions = stages.map((stage) => {
        const checked = checkRecording(join(dir, "finished/recordings"), `${ID}/${stage}.jsonl`);
        return checked.ok ? checked.sessionId : null;
      });
      const real = sessions.filter((session) => session !== null);
      return (
        stages.length >= 4 && real.length === stages.length && new Set(real).size === real.length
      );
    },
    tryNext: `Run bun run factory ${ID}, then --approve plan, then save-session --run ${ID}`,
  },
  {
    says: "a human approved the plan before the build stage started",
    kind: "presence",
    test: (dir) => {
      const folder = join(dir, "finished/recordings");
      if (hashListed(folder, `${ID}/state.json`, readManifest(folder))) return false;
      const state = readJson<State>(dir, `${SAVED}/state.json`);
      const approval = state?.approvals?.find((given) => given.gate === "plan-approval");
      const build = state?.history?.find((record) => record.stage === "build");
      return Boolean(approval && build && approval.at < build.at);
    },
    tryNext: `Read ${SAVED}/spec.md, then run the factory again with --approve plan`,
  },
  {
    says: `bun run factory ${ID} --replay reaches draft_pr`,
    kind: "behavioral",
    test: (dir) => {
      const outcome = replay(dir);
      return outcome.code === 0 && outcome.last.startsWith(`factory: ${ID} reached draft_pr`);
    },
    tryNext: `Run bun run factory ${ID} --replay and read the stage it stops at`,
  },
  {
    says: "the replay's verify is GREEN with pr-gate and holdout, and its PR body passes its check",
    kind: "behavioral",
    test: (dir) => {
      replay(dir);
      const evidence = JSON.parse(readRunFile(dir, "evidence.json") || "{}") as Evidence;
      const gates = evidence.gates ?? [];
      if (evidence.status !== "GREEN" || !gates.includes("pr-gate") || !gates.includes("holdout")) {
        return false;
      }
      const body = run(dir, ["bun", "factory/check-pr-body.ts", runFolder(dir), "--root", dir]);
      return body.code === 0;
    },
    tryNext: `Run bun run factory ${ID} --replay, then check-pr-body on .ai-sdlc/replays/${ID}`,
  },
  {
    says: "the reviewer read the change itself and ended with a verdict",
    kind: "behavioral",
    test: (dir) => {
      const folder = join(dir, "finished/recordings");
      if (!checkRecording(folder, `${ID}/review.jsonl`).ok) return false;
      if (hashListed(folder, `${ID}/review.md`, readManifest(folder))) return false;
      const verdict = /VERDICT:\W*(clean|blocking)/i.test(read(dir, `${SAVED}/review.md`));
      return verdict && readTheDiff(read(dir, `${SAVED}/review.jsonl`));
    },
    tryNext: "Check that the verify stage writes change.diff and the review prompt names it",
  },
  {
    says: "the replay's run folder passes the assignment check, and so does the sample",
    kind: "behavioral",
    test: async (dir) => {
      replay(dir);
      const { runFolderProblem } = await import(join(ROOT, "assignment/check.ts"));
      if (runFolderProblem(runFolder(dir), dir) !== null) return false;
      return runMainTest(dir, "assignment/check.test.ts", 6);
    },
    tryNext: `Run bun run factory ${ID} --replay, then bun test ./assignment/check.test.ts`,
  },
  {
    says: "the ratchet: a live ILI-107r run fixed the review's note, GREEN with its own holdout",
    kind: "behavioral",
    test: (dir) => {
      const folder = join(dir, "finished/recordings");
      const saved = `${RATCHET}/state.json`;
      if (!checkRecording(folder, `${RATCHET}/build.jsonl`).ok) return false;
      for (const file of [saved, `${RATCHET}/evidence.json`, `${RATCHET}/change.diff`]) {
        if (hashListed(folder, file, readManifest(folder))) return false;
      }
      const state = readJson<{ state?: string; mode?: string }>(folder, saved);
      const evidence = readJson<Evidence>(folder, `${RATCHET}/evidence.json`);
      const green = evidence?.status === "GREEN" && (evidence.gates ?? []).includes("holdout");
      const patch = read(dir, `finished/reference/${RATCHET}.patch`);
      const sameFix = patch !== "" && patch === read(folder, `${RATCHET}/change.diff`);
      return state?.state === "draft_pr" && state.mode === "live" && green && sameFix;
    },
    tryNext: "Run bun run factory ILI-107r, save it with save-session --run, copy its change.diff",
  },
];

export default rules;
