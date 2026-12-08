// Every scenario a product owner writes in holdout/<ID>/scenarios.md has a hidden test.
// A "## AC-N: name" heading needs a test("AC-N: name" in a .test.ts file in the same folder.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const HEADING = /^## (AC-\d+: .+)$/gm;

// The scenario names in one scenarios.md, in the order they are written.
export function scenarioNames(text: string): string[] {
  return [...text.matchAll(HEADING)].map((match) => (match[1] ?? "").trim());
}

// One line per scenario with no test of the same name, for every holdout folder under root.
export function scenarioProblems(root: string): string[] {
  const holdout = join(root, "holdout");
  if (!existsSync(holdout)) return [];
  const problems: string[] = [];
  for (const ticket of readdirSync(holdout)) {
    const folder = join(holdout, ticket);
    const scenarios = join(folder, "scenarios.md");
    if (!existsSync(scenarios)) continue;
    const testFiles = readdirSync(folder).filter((name) => name.endsWith(".test.ts"));
    const tests = testFiles.map((name) => readFileSync(join(folder, name), "utf8")).join("\n");
    for (const name of scenarioNames(readFileSync(scenarios, "utf8"))) {
      const named = tests.includes(`test("${name}"`) || tests.includes(`test('${name}'`);
      if (!named) problems.push(`${ticket}: scenario "${name}" has no test of the same name`);
    }
  }
  return problems;
}

if (import.meta.main) {
  const problems = scenarioProblems(process.argv[2] ?? process.cwd());
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exit(1);
  console.log("Every holdout scenario has a test of the same name.");
}
