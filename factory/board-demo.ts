// Builds a board root from three real saved factory runs, each frozen at a different step.
// The shots and a local look at the board use it, so every card shows a real run's files and spend.
// Usage: bun factory/board-demo.ts <folder>
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { type Step, stateAfter } from "./board";
import type { RunState } from "./schema";

const ROOT = join(import.meta.dir, "..");

// The files each stage writes. A frozen run gets only the files of the stages it finished.
const STAGE_FILES: Record<string, string[]> = {
  triage: ["ticket.md", "triage.json", "triage.jsonl"],
  spec: ["spec.md", "spec.jsonl"],
  build: ["build.md", "build.jsonl", "build.patch", "change.diff"],
  verify: ["verify.log", "evidence.json", "hints.md"],
  review: ["review.md", "review.jsonl"],
  pr: ["pr-body.md", "pr-command.txt", "judge.json"],
};

// diff names the saved file to show as the change. ILI-115's change.diff was cut against an old
// base and lists 515 files; its full.diff holds the 15 files the run really changed.
export type DemoRun = { recording: string; step: Step | null; diff?: string };

export const DEMO_RUNS: DemoRun[] = [
  {
    recording: "gates/ILI-102-factory",
    step: { after: "spec", next: "build", gate: "plan-approval" },
  },
  { recording: "gates/ILI-115", step: { after: "verify", next: "build" }, diff: "full.diff" },
  { recording: "ILI-107", step: null },
];

function copyNamed(source: string, target: string, names: Iterable<string>): void {
  for (const name of names) {
    if (existsSync(join(source, name))) copyFileSync(join(source, name), join(target, name));
  }
}

// The files a run has written once it finished these stages.
function filesOf(state: RunState): Set<string> {
  const stages = new Set(state.history.map((record) => record.stage));
  return new Set([...stages].flatMap((stage) => STAGE_FILES[stage] ?? []));
}

function copyRun(source: string, target: string, state: RunState, run: DemoRun): void {
  const allowed = filesOf(state);
  copyNamed(source, target, allowed);
  if (run.step) {
    // A run frozen mid-way shows that round's own files, saved in round<N>, not the final ones.
    const last = state.history[state.history.length - 1];
    const round = join(source, `round${last.round}`);
    if (existsSync(round))
      copyNamed(
        round,
        target,
        readdirSync(round).filter((name) => allowed.has(name)),
      );
    rmSync(join(target, "hints.md"), { force: true });
  }
  if (run.diff && allowed.has("change.diff")) {
    copyFileSync(join(source, run.diff), join(target, "change.diff"));
  }
}

export function buildDemoRoot(root: string, runs: DemoRun[] = DEMO_RUNS): string[] {
  mkdirSync(join(root, "backlog"), { recursive: true });
  return runs.map((run) => {
    const source = join(ROOT, "finished", "recordings", run.recording);
    const final = JSON.parse(readFileSync(join(source, "state.json"), "utf8")) as RunState;
    const state = run.step ? stateAfter(final, run.step) : final;
    const target = join(root, ".ai-sdlc", "runs", state.id);
    mkdirSync(target, { recursive: true });
    copyRun(source, target, state, run);
    writeFileSync(join(target, "state.json"), JSON.stringify(state, null, 2));
    copyFileSync(join(ROOT, "backlog", `${state.id}.md`), join(root, "backlog", `${state.id}.md`));
    return state.id;
  });
}

if (import.meta.main) {
  const folder = process.argv[2];
  if (!folder) {
    console.error("Give a folder: bun factory/board-demo.ts <folder>");
    process.exit(1);
  }
  const ids = buildDemoRoot(folder);
  console.log(`board demo: ${ids.join(", ")} in ${folder}`);
}
