// The lesson page check passes a good page and names the problem on each bad one.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DRY_RUN_DAY, lessonProblems, runValue } from "../../scripts/lessons";
import { ROOT } from "../../scripts/structure";

const folder = join(ROOT, "fixtures", "lessons");
const BEFORE_DRY_RUN = "2026-12-06";

function errorsOn(name: string, today = BEFORE_DRY_RUN, page = name): string[] {
  const markdown = readFileSync(join(folder, name), "utf8");
  const problems = lessonProblems(page, markdown, folder, today);
  return problems.filter((problem) => problem.level === "error").map((item) => item.message);
}

describe("lesson page shape", () => {
  test("a run key reads a value at any depth", () => {
    expect(runValue(folder, "m05.json", "nested/rate")).toBe(0.5);
    expect(runValue(folder, "m05.json", "nested/missing")).toBeUndefined();
  });

  test("a measured number with no run comment fails", () => {
    const markdown = readFileSync(join(folder, "good.md"), "utf8").replace(
      / <!-- run:[^>]*-->/,
      "",
    );
    const problems = lessonProblems("good.md", markdown, folder, BEFORE_DRY_RUN);
    const errors = problems.filter((problem) => problem.level === "error");
    const hint = "add <!-- run: NN-file.json#key -->, one key per number";
    expect(errors.map((problem) => problem.message)).toEqual([
      `Measured line names 0 run keys but needs 2 keys for 12, 12: ${hint}`,
    ]);
  });

  test("a measured number that cites another lesson's run fails", () => {
    expect(errorsOn("good.md", BEFORE_DRY_RUN, "07-good.md")).toEqual([
      'Measured number "12" cites m05.json, which is not a 07- run',
      'Measured number "12" cites m05.json, which is not a 07- run',
    ]);
  });

  test("the good page has no errors before the dry run day", () => {
    expect(errorsOn("good.md")).toEqual([]);
  });

  test("a TBD-dry-run left over warns before the dry run day", () => {
    const markdown = readFileSync(join(folder, "good.md"), "utf8");
    const problems = lessonProblems("good.md", markdown, folder, BEFORE_DRY_RUN);
    expect(problems.map((problem) => problem.level)).toEqual(["warn"]);
  });

  test("a TBD-dry-run left over fails from the dry run day", () => {
    expect(errorsOn("good.md", DRY_RUN_DAY)).toEqual([
      `1 TBD-dry-run left under "### What we measured"; it fails from ${DRY_RUN_DAY}`,
    ]);
  });

  const cases: Array<[string, string]> = [
    ["bad-frontmatter.md", "frontmatter has no description"],
    [
      "bad-missing-heading.md",
      'heading "## 4. Code Pointer" is missing (found "## 5. Self-Check" there)',
    ],
    [
      "bad-order.md",
      'headings out of order: "## 4. Code Pointer" stands where "## 3. Hands-On Steps" belongs',
    ],
    [
      "bad-no-prompt.md",
      '"## 3. Hands-On Steps" has no ```prompt fence: every step is a prompt to Claude',
    ],
    ["bad-no-mermaid.md", '"## 2. Picture & Mental Model" has no ```mermaid diagram'],
    ["bad-ordinal.md", 'ordinal label "lab one": name the lesson or the step instead'],
    [
      "bad-results-number.md",
      'Measured number "11" does not match m05.json#measures/hooks.blocked (12)',
    ],
  ];

  for (const [name, message] of cases) {
    test(`${name} fails with one named problem`, () => {
      expect(errorsOn(name)).toEqual([message]);
    });
  }
});
