// The spec check: a machine reads spec.md and names every reason it is too weak to build from.
// A spec needs Acceptance, Non-goals and Assumptions sections, and each AC the ticket lists needs
// an acceptance line that names its test as "Test: <path>.test.ts", or <path>.spec.ts for a
// browser test. Empty means it passes.
import { sectionLines, testsFromSpec } from "./pr-body";

export const SPEC_SECTIONS = ["Acceptance", "Non-goals", "Assumptions"] as const;

function hasSection(spec: string, heading: string): boolean {
  const wanted = `## ${heading.toLowerCase()}`;
  const lines = spec.split("\n");
  return lines.some((line) => line.trim().toLowerCase() === wanted);
}

function criterionProblem(
  criterion: string,
  lines: string[],
  tests: Map<string, string>,
): string | null {
  const named = new RegExp(`\\b${criterion}\\b`);
  if (!lines.some((line) => named.test(line))) return `${criterion} has no acceptance line`;
  const test = tests.get(criterion);
  if (!test) return `${criterion} names no test`;
  if (!/^\S+\.(test|spec)\.ts$/.test(test)) {
    return `${criterion} names "${test}", which is not a .test.ts or .spec.ts path`;
  }
  return null;
}

// Every problem with one spec, given the AC ids its ticket lists. Empty means it passes.
export function checkSpec(spec: string, acs: string[]): string[] {
  const first = spec.split("\n").find((line) => line.trim() !== "") ?? "";
  const opening = first.startsWith("# ")
    ? []
    : [`spec must open with its "# " title, not "${first}"`];
  const missing = SPEC_SECTIONS.filter((heading) => !hasSection(spec, heading));
  const problems = opening.concat(missing.map((heading) => `spec has no "## ${heading}" section`));
  const lines = sectionLines(spec, "Acceptance");
  const tests = testsFromSpec(lines.join("\n"));
  for (const criterion of acs) {
    const problem = criterionProblem(criterion, lines, tests);
    if (problem) problems.push(problem);
  }
  return problems;
}
