// The goal table: a proof must name a real rule or test by its exact words, and every rule and
// holdout folder must prove some goal.
import { afterAll, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GOAL_HEADER, goalProblems } from "../../scripts/goals";

const root = mkdtempSync(join(tmpdir(), "goals-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
mkdirSync(join(root, "checks"));
mkdirSync(join(root, "tests"));
mkdirSync(join(root, "holdout/ILI-900"), { recursive: true });
const rule = (says: string) => `{ says: "${says}", kind: "presence", test: () => true }`;
writeFileSync(
  join(root, "checks/01-toy.ts"),
  `export default [${rule("the toy rule holds")}, ${rule("a second toy rule holds")}];\n`,
);
writeFileSync(join(root, "tests/toy.test.ts"), `test("the toy works", () => {});\n`);

const table = (...rows: string[]) => [GOAL_HEADER, "| --- | --- | --- | --- |", ...rows].join("\n");
const LESSON = "Factory Blueprint";
const TOY_TEST = "`tests/toy.test.ts::the toy works`";
const GOOD = [
  `| Toy | ${LESSON} | \`checks/01-toy.ts::the toy rule holds\`, ${TOY_TEST} | built |`,
  `| Toy two | ${LESSON} | \`checks/01-toy.ts::a second toy rule holds\` | built |`,
  `| Ticket | Homework | \`holdout/ILI-900/\` | built |`,
];

test("a table that names every rule and holdout by its exact words passes", async () => {
  expect(await goalProblems(table(...GOOD), root)).toEqual([]);
});

test("a built row naming a test that was renamed fails", async () => {
  const renamed = GOOD[0]?.replace("the toy works", "the toy still works") ?? "";
  expect(await goalProblems(table(renamed, ...GOOD.slice(1)), root)).toEqual([
    'docs/coverage.md goal "Toy": tests/toy.test.ts has no test named "the toy still works"',
  ]);
});

test("a rule that no row names fails", async () => {
  expect(await goalProblems(table(GOOD[0] ?? "", GOOD[2] ?? ""), root)).toEqual([
    'checks/01-toy.ts rule "a second toy rule holds" proves no goal',
  ]);
});

test("a holdout folder that no row names fails", async () => {
  expect(await goalProblems(table(...GOOD.slice(0, 2)), root)).toEqual([
    "holdout/ILI-900/ proves no goal: name it in a row",
  ]);
});

test("a row with a lesson that is not in the syllabus fails", async () => {
  const wrong = GOOD[1]?.replace(LESSON, "Lesson Nine") ?? "";
  expect(await goalProblems(table(GOOD[0] ?? "", wrong, GOOD[2] ?? ""), root)).toEqual([
    'docs/coverage.md goal "Toy two": "Lesson Nine" is not a lesson',
  ]);
});

test("a planned row may name a proof that does not exist yet", async () => {
  const open = `| Later | ${LESSON} | \`tests/later.test.ts::not written yet\` | planned |`;
  expect(await goalProblems(table(...GOOD, open), root)).toEqual([]);
});
