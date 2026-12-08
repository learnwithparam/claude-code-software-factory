// bun scripts/measures.ts: every number we claim comes from a real run.
// docs/measures.md has one table row per number. A row says "pending" until a run writes it.
// A row with a value must name its run file (docs/runs/<name>.json), and that file must hold
// the same number at measures.<measure>. A run file looks like:
//   { "measures": { "<measure>": <number> }, "commit": "<sha>", "at": "<when>" }
// Exit 1 on a row whose number is not in its run file, or a run file whose commit is not in git.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { ROOT } from "./structure";
import { formatSpread, type Metric, measureSpread, varianceProblem } from "./variance";

export const HEADER = "| Measure | What it counts | Lesson | Value | Run |";
export const PENDING = "pending";

export type Row = { measure: string; value: string; run: string };

export function parseRows(text: string): Row[] {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => line.trim() === HEADER);
  if (start < 0) return [];
  const rows: Row[] = [];
  for (const line of lines.slice(start + 2)) {
    if (!line.startsWith("|")) break;
    const cells = line.split("|").slice(1, -1);
    const [measure, , , value, run] = cells.map((cell) => cell.trim());
    rows.push({ measure: measure.replace(/`/g, ""), value, run });
  }
  return rows;
}

// "[m07.json](runs/m07.json)" or "runs/m07.json": the path, read from docs/ like a link.
function runPath(cell: string): string {
  return cell.match(/\]\(([^)]+)\)/)?.[1] ?? cell;
}

function runValue(root: string, cell: string, measure: string): number | string {
  const path = runPath(cell);
  if (!path || path === "-") return "names no run file";
  const file = join(root, "docs", path);
  if (!existsSync(file)) return `run file docs/${path} does not exist`;
  const value = JSON.parse(readFileSync(file, "utf8")).measures?.[measure];
  if (typeof value !== "number") return `docs/${path} has no number at measures.${measure}`;
  return value;
}

// "12 / 15 / 20" is min / median / max over a recording and its two variance runs.
// The Run cell links the recording folder, and the measure ends in .turns or .files_changed.
function spreadProblem(root: string, row: Row): string {
  const metric = row.measure.split(".").pop();
  if (metric !== "turns" && metric !== "files_changed") {
    return "a min / median / max value needs a measure ending in .turns or .files_changed";
  }
  const path = runPath(row.run);
  const target = join(root, "docs", path);
  if (!path || path === "-" || !existsSync(target)) return `recording docs/${path} does not exist`;
  // A link to one stream file measures only that stream (and its patch) in each run folder.
  const stream = target.endsWith(".jsonl") ? basename(target, ".jsonl") : undefined;
  const recording = stream ? dirname(target) : target;
  const problem = varianceProblem(recording);
  if (problem) return problem;
  const found = formatSpread(measureSpread(recording, metric as Metric, stream));
  return found === row.value ? "" : `says ${row.value}, but the runs say ${found}`;
}

function rowProblem(root: string, row: Row): string | null {
  if (row.value === PENDING) return null;
  if (row.value.includes(" / ")) return spreadProblem(root, row) || null;
  const claimed = Number(row.value.replace(/,/g, ""));
  if (row.value === "" || Number.isNaN(claimed)) return `value "${row.value}" is not a number`;
  const found = runValue(root, row.run, row.measure);
  if (typeof found === "string") return found;
  if (found !== claimed) return `says ${row.value}, but the run file says ${found}`;
  return null;
}

export function checkMeasures(text: string, root = ROOT): string[] {
  const rows = parseRows(text);
  if (rows.length === 0) return [`docs/measures.md: no table with the header "${HEADER}"`];
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const where = `docs/measures.md "${row.measure}"`;
    if (seen.has(row.measure)) problems.push(`${where}: listed twice`);
    seen.add(row.measure);
    const problem = rowProblem(root, row);
    if (problem) problems.push(`${where}: ${problem}`);
  }
  return problems;
}

// Every run file's commit must be a real commit in this repo, so a reader can check out the run.
export function runCommitProblems(runs: string, root = ROOT): string[] {
  if (!existsSync(runs)) return [];
  const problems: string[] = [];
  for (const name of readdirSync(runs).filter((file) => file.endsWith(".json"))) {
    const commit = JSON.parse(readFileSync(join(runs, name), "utf8")).commit;
    if (typeof commit !== "string") continue;
    const found = Bun.spawnSync(["git", "cat-file", "-e", `${commit}^{commit}`], { cwd: root });
    if (found.exitCode !== 0) problems.push(`docs/runs/${name}: commit ${commit} is not in git`);
  }
  return problems;
}

if (import.meta.main) {
  const text = readFileSync(join(ROOT, "docs", "measures.md"), "utf8");
  const problems = [...checkMeasures(text), ...runCommitProblems(join(ROOT, "docs", "runs"))];
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exit(1);
  const rows = parseRows(text);
  const measured = rows.filter((row) => row.value !== PENDING).length;
  const pending = rows.length - measured;
  console.log(`measures: ${measured} match their run files, ${pending} still ${PENDING}.`);
}
