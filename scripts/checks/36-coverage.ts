// Every Maven promise has a lesson and a check that proves it (docs/coverage.md).
// - Each row names a lesson from the Maven agenda and at least one check file or script.
// - A row marked built must name files that exist. A planned row waits for its module.
// - Every module check in checks/NN-*.ts is named in some row, so no check proves nothing.
// - The Goals table names each goal's exact rule or test (scripts/goals.ts).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { goalProblems, parseGoals } from "../goals";
import { ROOT } from "../structure";
import { LESSON_NAMES } from "../syllabus";

export const HEADER = "| Maven promise | Lesson | Proved by | Status |";
const STATUSES = ["built", "planned"];

type Row = { promise: string; lessons: string[]; paths: string[]; status: string };

export function parseRows(text: string): Row[] {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => line.trim() === HEADER);
  if (start < 0) return [];
  const rows: Row[] = [];
  for (const line of lines.slice(start + 2)) {
    if (!line.startsWith("|")) break;
    const cells = line.split("|");
    const [promise, lessonCell, proof, status] = cells.slice(1, -1);
    const spans = proof.match(/`[^`]+`/g) ?? [];
    const inner = spans.map((span) => span.slice(1, -1));
    const paths = inner.filter((span) => span.includes("/"));
    const lessons = lessonCell.split(";").map((lesson) => lesson.trim());
    rows.push({ promise: promise.trim(), lessons, paths, status: status.trim() });
  }
  return rows;
}

function rowProblems(row: Row, root: string): string[] {
  const where = `docs/coverage.md "${row.promise}"`;
  const problems: string[] = [];
  const unknown = row.lessons.filter((lesson) => !LESSON_NAMES.includes(lesson));
  for (const lesson of unknown) problems.push(`${where}: "${lesson}" is not a lesson`);
  if (row.paths.length === 0) problems.push(`${where}: names no check file or script`);
  if (!STATUSES.includes(row.status)) problems.push(`${where}: status must be built or planned`);
  if (row.status !== "built") return problems;
  const missing = row.paths.filter((path) => !existsSync(join(root, path)));
  for (const path of missing) problems.push(`${where}: marked built, but ${path} does not exist`);
  return problems;
}

export function moduleChecks(root: string): string[] {
  const folder = join(root, "checks");
  if (!existsSync(folder)) return [];
  const files = readdirSync(folder).filter((name) => /^\d\d-.+\.ts$/.test(name));
  return files.map((name) => `checks/${name}`);
}

export function coverageProblems(text: string, root = ROOT): string[] {
  const rows = parseRows(text);
  if (rows.length === 0) return [`docs/coverage.md: no table with the header "${HEADER}"`];
  const problems = rows.flatMap((row) => rowProblems(row, root));
  const named = new Set(rows.flatMap((row) => row.paths));
  const orphans = moduleChecks(root).filter((path) => !named.has(path));
  for (const path of orphans) problems.push(`${path} proves no promise: name it in a row`);
  return problems;
}

if (import.meta.main) {
  const text = readFileSync(join(ROOT, "docs", "coverage.md"), "utf8");
  const problems = [...coverageProblems(text), ...(await goalProblems(text))];
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exit(1);
  const rows = parseRows(text);
  const built = rows.filter((row) => row.status === "built").length;
  console.log(`coverage: ${rows.length} promises, ${built} built and checked, the rest planned.`);
  const goals = parseGoals(text);
  const open = goals.filter((goal) => goal.status === "planned").length;
  console.log(
    `goals: ${goals.length - open} of ${goals.length} proved by name, ${open} still open.`,
  );
}
