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

describe("variance: min / median / max over three runs", () => {
  const root = mkdtempSync(join(tmpdir(), "variance-"));
  afterAll(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "docs"));
  const recording = join(root, "finished", "job");
  // One saved run: a stream that took this many turns, and a diff over these files.
  const saveRun = (folder: string, turns: number, files: string[]) => {
    mkdirSync(folder, { recursive: true });
    const result = JSON.stringify({ type: "result", num_turns: turns });
    writeFileSync(join(folder, "build.jsonl"), `${result}\n`);
    const headers = files.map((file) => `diff --git a/${file} b/${file}\n`).join("");
    writeFileSync(join(folder, "change.diff"), headers);
  };
  saveRun(recording, 20, ["a.ts", "b.ts"]);
  saveRun(join(recording, "variance", "run-2"), 12, ["a.ts"]);
  const row = (value: string) =>
    table(`| \`job.turns\` | turns per run | Capstone | ${value} | [job](../finished/job) |`);

  test("a recording with only one variance run fails and says it needs 3 runs", () => {
    expect(checkMeasures(row("12 / 16 / 20"), root)).toEqual([
      'docs/measures.md "job.turns": needs 3 runs: variance/run-3 missing',
    ]);
  });

  test("three runs give min / median / max from the saved streams", () => {
    saveRun(join(recording, "variance", "run-3"), 16, ["a.ts", "b.ts", "c.ts"]);
    expect(checkMeasures(row("12 / 16 / 20"), root)).toEqual([]);
    const files = table(
      "| `job.files_changed` | files per run | Capstone | 1 / 2 / 3 | [job](../finished/job) |",
    );
    expect(checkMeasures(files, root)).toEqual([]);
  });

  test("a link to one stream counts only that stream and its patch in each run", () => {
    const other = join(root, "finished", "mixed");
    // Each run folder holds the ordered job and, in the first run, a second job of another kind.
    const saveOrdered = (folder: string, turns: number, files: string[]) => {
      mkdirSync(folder, { recursive: true });
      writeFileSync(
        join(folder, "ordered.jsonl"),
        `${JSON.stringify({ type: "result", num_turns: turns })}\n`,
      );
      const headers = files.map((file) => `diff --git a/${file} b/${file}\n`).join("");
      writeFileSync(join(folder, "ordered.patch"), headers);
    };
    saveOrdered(other, 14, ["a.ts"]);
    writeFileSync(
      join(other, "guided.jsonl"),
      `${JSON.stringify({ type: "result", num_turns: 90 })}\n`,
    );
    writeFileSync(
      join(other, "guided.patch"),
      "diff --git a/x.ts b/x.ts\ndiff --git a/y.ts b/y.ts\n",
    );
    saveOrdered(join(other, "variance", "run-2"), 10, ["a.ts", "b.ts"]);
    saveOrdered(join(other, "variance", "run-3"), 12, ["a.ts", "b.ts", "c.ts"]);
    const link = "[mixed](../finished/mixed/ordered.jsonl)";
    const turns = table(`| \`mixed.turns\` | turns per run | Capstone | 10 / 12 / 14 | ${link} |`);
    const files = table(
      `| \`mixed.files_changed\` | files per run | Capstone | 1 / 2 / 3 | ${link} |`,
    );
    expect(checkMeasures(turns, root)).toEqual([]);
    expect(checkMeasures(files, root)).toEqual([]);
  });

  test("a spread that differs from the runs fails", () => {
    expect(checkMeasures(row("12 / 15 / 20"), root)).toEqual([
      'docs/measures.md "job.turns": says 12 / 15 / 20, but the runs say 12 / 16 / 20',
    ]);
  });
});
