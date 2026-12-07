// The scenario check names a scenario with no hidden test, and passes this repo.
import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { scenarioProblems } from "../../scripts/scenarios";

test("a scenario with no test of the same name is named", () => {
  const root = mkdtempSync(join(tmpdir(), "scenarios-"));
  try {
    const folder = join(root, "holdout", "ILI-900");
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, "scenarios.md"), "## AC-1: one\n\n## AC-2: two\n");
    writeFileSync(join(folder, "x.test.ts"), 'test("AC-1: one", () => {});\n');
    expect(scenarioProblems(root)).toEqual([
      'ILI-900: scenario "AC-2: two" has no test of the same name',
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("every holdout scenario in this repo has a test of the same name", () => {
  expect(scenarioProblems(join(import.meta.dir, "../.."))).toEqual([]);
});
