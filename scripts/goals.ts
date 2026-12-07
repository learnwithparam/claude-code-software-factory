// The goal table in docs/coverage.md: every goal of the course names the exact rule or test that
// proves it. A proof is `file::name`, where name is a rule's says text or a test's title, or a
// holdout folder like `holdout/ILI-102/`. A built row must resolve; a planned row is an open goal.
// Every rule in checks/ and every holdout folder must be named by some row.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./structure";
import { LESSON_NAMES } from "./syllabus";

export const GOAL_HEADER = "| Goal | Lesson | Proof | Status |";

export type Goal = { goal: string; lesson: string; proofs: string[]; status: string };

export function parseGoals(text: string): Goal[] {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => line.trim() === GOAL_HEADER);
  if (start < 0) return [];
  const goals: Goal[] = [];
  for (const line of lines.slice(start + 2)) {
    if (!line.startsWith("|")) break;
    const [goal = "", lesson = "", proof = "", status = ""] = line.split("|").slice(1, -1);
    const proofs = (proof.match(/`[^`]+`/g) ?? []).map((span) => span.slice(1, -1));
    const row = { goal: goal.trim(), lesson: lesson.trim(), proofs, status: status.trim() };
    goals.push(row);
  }
  return goals;
}

// Every rule's says text, by file, read from the rules themselves so template text is filled in.
export async function rulesByFile(root: string): Promise<Map<string, string[]>> {
  const folder = join(root, "checks");
  const found = new Map<string, string[]>();
  if (!existsSync(folder)) return found;
  for (const name of readdirSync(folder)
    .filter((file) => /^\d\d-.+\.ts$/.test(file))
    .sort()) {
    const module = (await import(join(folder, name))) as { default: { says: string }[] };
    found.set(
      `checks/${name}`,
      module.default.map((rule) => rule.says),
    );
  }
  return found;
}

export function holdoutFolders(root: string): string[] {
  const folder = join(root, "holdout");
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((name) => /^ILI-/.test(name))
    .map((name) => `holdout/${name}/`);
}

const quoted = (name: string) => [`"${name}"`, `'${name}'`, `\`${name}\``];

// Empty when the proof resolves, else what is wrong with it.
function proofProblem(proof: string, root: string, rules: Map<string, string[]>): string {
  if (proof.startsWith("holdout/") && proof.endsWith("/")) {
    return holdoutFolders(root).includes(proof) ? "" : `${proof} is not a holdout folder`;
  }
  const [file = "", name = ""] = proof.split("::");
  if (!name) return `${proof} names no rule or test: write file::name`;
  if (!existsSync(join(root, file))) return `${file} does not exist`;
  const says = rules.get(file);
  if (says) return says.includes(name) ? "" : `${file} has no rule that says "${name}"`;
  const text = readFileSync(join(root, file), "utf8");
  const named = quoted(name).some((title) => text.includes(`test(${title}`));
  return named ? "" : `${file} has no test named "${name}"`;
}

function rowProblems(goal: Goal, root: string, rules: Map<string, string[]>): string[] {
  const where = `docs/coverage.md goal "${goal.goal}"`;
  const problems: string[] = [];
  if (!LESSON_NAMES.includes(goal.lesson))
    problems.push(`${where}: "${goal.lesson}" is not a lesson`);
  if (goal.proofs.length === 0) problems.push(`${where}: names no proof`);
  if (!["built", "planned"].includes(goal.status)) {
    problems.push(`${where}: status must be built or planned`);
  }
  if (goal.status !== "built") return problems;
  const broken = goal.proofs.map((proof) => proofProblem(proof, root, rules)).filter(Boolean);
  return [...problems, ...broken.map((problem) => `${where}: ${problem}`)];
}

// Rules and holdout folders that no row names.
function unnamed(goals: Goal[], root: string, rules: Map<string, string[]>): string[] {
  const named = new Set(goals.flatMap((goal) => goal.proofs));
  const problems: string[] = [];
  for (const [file, says] of rules) {
    const missing = says.filter((rule) => !named.has(`${file}::${rule}`));
    problems.push(...missing.map((rule) => `${file} rule "${rule}" proves no goal`));
  }
  const folders = holdoutFolders(root).filter((folder) => !named.has(folder));
  return [...problems, ...folders.map((folder) => `${folder} proves no goal: name it in a row`)];
}

export async function goalProblems(text: string, root = ROOT): Promise<string[]> {
  const goals = parseGoals(text);
  if (goals.length === 0) return [`docs/coverage.md: no table with the header "${GOAL_HEADER}"`];
  const rules = await rulesByFile(root);
  const rows = goals.flatMap((goal) => rowProblems(goal, root, rules));
  return [...rows, ...unnamed(goals, root, rules)];
}
