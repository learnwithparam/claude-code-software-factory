// One live run can be lucky. A heavy recording keeps two more runs of the same job under
// <recording>/variance/run-2 and run-3, and docs/measures.md shows "min / median / max" for it.
// The numbers come from the saved files: turns from each stream's result event, files from
// the diff headers. Nothing is typed by hand.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export const VARIANCE = "variance";
export const RUNS_NEEDED = ["run-2", "run-3"];

export type Spread = { min: number; median: number; max: number };
export type Metric = "turns" | "files_changed";

function filesUnder(folder: string, keep: (name: string) => boolean): string[] {
  const found: string[] = [];
  for (const name of readdirSync(folder)) {
    if (name === VARIANCE) continue;
    const path = join(folder, name);
    if (statSync(path).isDirectory()) found.push(...filesUnder(path, keep));
    else if (keep(name)) found.push(path);
  }
  return found;
}

// Every stream ends with one result event. Its num_turns is that session's turn count.
export function turnsOf(runFolder: string): number {
  let turns = 0;
  for (const file of filesUnder(runFolder, (name) => name.endsWith(".jsonl"))) {
    for (const line of readFileSync(file, "utf8").split("\n")) {
      if (!line.includes('"type":"result"')) continue;
      const event = JSON.parse(line) as { type?: string; num_turns?: unknown };
      if (event.type === "result" && typeof event.num_turns === "number") {
        turns += event.num_turns;
      }
    }
  }
  return turns;
}

// The files a run changed: each "diff --git a/<path>" header, counted once.
export function filesChangedOf(runFolder: string): number {
  const paths = new Set<string>();
  const diffs = filesUnder(runFolder, (name) => name.endsWith(".diff") || name.endsWith(".patch"));
  for (const file of diffs) {
    for (const match of readFileSync(file, "utf8").matchAll(/^diff --git a\/(\S+)/gm)) {
      paths.add(match[1]);
    }
  }
  return paths.size;
}

export function spread(values: number[]): Spread {
  const sorted = [...values].sort((left, right) => left - right);
  return {
    min: sorted[0],
    median: sorted[Math.floor(sorted.length / 2)],
    max: sorted[sorted.length - 1],
  };
}

// The three run folders of a recording: the recording itself is run 1.
export function runFolders(recording: string): string[] {
  return [recording, ...RUNS_NEEDED.map((run) => join(recording, VARIANCE, run))];
}

export function varianceProblem(recording: string): string | null {
  const missing = RUNS_NEEDED.filter((run) => !existsSync(join(recording, VARIANCE, run)));
  if (missing.length === 0) return null;
  return `needs 3 runs: ${VARIANCE}/${missing.join(" and ")} missing`;
}

export function measureSpread(recording: string, metric: Metric): Spread {
  const measure = metric === "turns" ? turnsOf : filesChangedOf;
  return spread(runFolders(recording).map(measure));
}

export function formatSpread(value: Spread): string {
  return `${value.min} / ${value.median} / ${value.max}`;
}
