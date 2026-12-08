// The lesson page check passes a good page and names the problem on each bad one.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DRY_RUN_DAY, lessonProblems, runNumbers } from "../../scripts/lessons";
import { ROOT } from "../../scripts/structure";

const folder = join(ROOT, "fixtures", "lessons");
const numbers = runNumbers(folder);
const BEFORE_DRY_RUN = "2026-12-06";

function errorsOn(name: string, today = BEFORE_DRY_RUN): string[] {
  const markdown = readFileSync(join(folder, name), "utf8");
  const problems = lessonProblems(name, markdown, numbers, today);
  return problems.filter((problem) => problem.level === "error").map((item) => item.message);
}

describe("lesson page shape", () => {
  test("run numbers are read from every docs/runs file, at any depth", () => {
    expect([...numbers].sort()).toEqual([0.5, 12]);
  });

  test("the good page has no errors before the dry run day", () => {
    expect(errorsOn("good.md")).toEqual([]);
  });

  test("a TBD-dry-run left over warns before the dry run day", () => {
    const markdown = readFileSync(join(folder, "good.md"), "utf8");
    const problems = lessonProblems("good.md", markdown, numbers, BEFORE_DRY_RUN);
    expect(problems.map((problem) => problem.level)).toEqual(["warn"]);
  });

  test("a TBD-dry-run left over fails from the dry run day", () => {
    expect(errorsOn("good.md", DRY_RUN_DAY)).toEqual([
      `1 TBD-dry-run left under Results; it fails from ${DRY_RUN_DAY}`,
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
      'headings out of order: "## 5. Self-Check" stands where "## 4. Code Pointer" belongs',
    ],
    [
      "bad-no-prompt.md",
      '"## 3. Hands-On Steps" has no ```prompt fence: every step is a prompt to Claude',
    ],
    ["bad-no-mermaid.md", '"## 2. Picture & Mental Model" has no ```mermaid diagram'],
    ["bad-ordinal.md", 'ordinal label "lab one": name the lesson or the step instead'],
    [
      "bad-results-number.md",
      'Results number "11" is in no docs/runs/*.json file: use TBD-dry-run or a run',
    ],
  ];

  for (const [name, message] of cases) {
    test(`${name} fails with one named problem`, () => {
      expect(errorsOn(name)).toEqual([message]);
    });
  }
});
