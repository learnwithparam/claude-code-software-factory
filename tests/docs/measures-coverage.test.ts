// docs/measures.md and docs/coverage.md: each rule passes a good table and names a bad row.
import { afterAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { coverageProblems } from "../../scripts/checks/36-coverage";
import { checkMeasures, HEADER, runCommitProblems } from "../../scripts/measures";
import { ROOT } from "../../scripts/structure";

// fixtures/lessons/docs/runs/m05.json holds hooks.blocked = 12.
const runsRoot = join(ROOT, "fixtures", "lessons");
const table = (...rows: string[]) =>
  [HEADER, "| --- | --- | --- | --- | --- |", ...rows].join("\n");

describe("measures", () => {
  test("a pending row and a row that matches its run file pass", () => {
    const text = table(
      "| `hooks.blocked` | risky calls blocked | Hooks | 12 | [m05.json](runs/m05.json) |",
      "| `gates.red` | gate RED before the fix | Gates | pending | - |",
    );
    expect(checkMeasures(text, runsRoot)).toEqual([]);
  });

  test("a number that differs from its run file fails", () => {
    const text = table("| `hooks.blocked` | blocked | Hooks | 11 | [m05.json](runs/m05.json) |");
    expect(checkMeasures(text, runsRoot)).toEqual([
      'docs/measures.md "hooks.blocked": says 11, but the run file says 12',
    ]);
  });

  test("a number with no run file fails", () => {
    const text = table("| `walk.tags` | tags that hold | Capstone | 9 | - |");
    expect(checkMeasures(text, runsRoot)).toEqual([
      'docs/measures.md "walk.tags": names no run file',
    ]);
  });

  test("a run file that does not exist fails", () => {
    const text = table("| `walk.tags` | tags | Capstone | 9 | runs/walk.json |");
    expect(checkMeasures(text, runsRoot)).toEqual([
      'docs/measures.md "walk.tags": run file docs/runs/walk.json does not exist',
    ]);
  });
});

const COVERAGE_HEADER = "| Maven promise | Lesson | Proved by | Status |";
const coverage = (...rows: string[]) => [COVERAGE_HEADER, "|---|---|---|---|", ...rows].join("\n");

describe("run commits", () => {
  const runs = mkdtempSync(join(tmpdir(), "run-commits-"));
  afterAll(() => rmSync(runs, { recursive: true, force: true }));
  const head = Bun.spawnSync(["git", "rev-parse", "HEAD"], { cwd: ROOT }).stdout.toString().trim();

  test("a run file whose commit is in git passes", () => {
    writeFileSync(join(runs, "01-real.json"), JSON.stringify({ commit: head }));
    expect(runCommitProblems(runs)).toEqual([]);
  });

  test("a run file whose commit is not in git fails", () => {
    const missing = "0".repeat(40);
    writeFileSync(join(runs, "02-gone.json"), JSON.stringify({ commit: missing }));
    expect(runCommitProblems(runs)).toEqual([
      `docs/runs/02-gone.json: commit ${missing} is not in git`,
    ]);
  });
});

describe("coverage", () => {
  const root = mkdtempSync(join(tmpdir(), "coverage-"));
  mkdirSync(join(root, "checks"));
  writeFileSync(join(root, "checks", "01-blueprint.ts"), "export default [];\n");

  test("a built row whose check exists and a planned row pass", () => {
    const text = coverage(
      "| Five stages | Factory Blueprint | `checks/01-blueprint.ts` | built |",
      "| Linters | Deterministic Verification Gates | `checks/07-gates.ts` | planned |",
    );
    expect(coverageProblems(text, root)).toEqual([]);
  });

  test("a built row whose check does not exist fails", () => {
    const text = coverage(
      "| Five stages | Factory Blueprint | `checks/01-blueprint.ts` | built |",
      "| Linters | Deterministic Verification Gates | `checks/07-gates.ts` | built |",
    );
    expect(coverageProblems(text, root)).toEqual([
      'docs/coverage.md "Linters": marked built, but checks/07-gates.ts does not exist',
    ]);
  });

  test("a module check named in no row fails", () => {
    const text = coverage(
      "| Linters | Deterministic Verification Gates | `checks/07-gates.ts` | planned |",
    );
    expect(coverageProblems(text, root)).toEqual([
      "checks/01-blueprint.ts proves no promise: name it in a row",
    ]);
  });

  test("a row with no check, an unknown lesson or status fails", () => {
    const text = coverage(
      "| Five stages | Factory Blueprint | `checks/01-blueprint.ts` | built |",
      "| Speed | Lesson Nine | a fast run | done |",
    );
    expect(coverageProblems(text, root)).toEqual([
      'docs/coverage.md "Speed": "Lesson Nine" is not a lesson',
      'docs/coverage.md "Speed": names no check file or script',
      'docs/coverage.md "Speed": status must be built or planned',
    ]);
  });

  afterAll(() => rmSync(root, { recursive: true, force: true }));
});
