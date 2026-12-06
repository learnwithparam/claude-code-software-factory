// The text audit allows coding words inside prompt fences and fails on them outside.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../../scripts/structure";
import { auditProblems } from "../../scripts/text-audit";

const folder = join(ROOT, "fixtures", "text-audit");
const read = (name: string) => readFileSync(join(folder, name), "utf8");

describe("text audit", () => {
  test("coding words inside a prompt fence, or with Claude as the doer, pass", () => {
    expect(auditProblems("good.md", read("good.md"))).toEqual([]);
  });

  test("the lesson fixture with a prompt fence passes", () => {
    const page = readFileSync(join(ROOT, "fixtures", "lessons", "good.md"), "utf8");
    expect(auditProblems("good.md", page)).toEqual([]);
  });

  test("each order to write code outside a prompt is named with its line", () => {
    const found = auditProblems("bad.md", read("bad.md"));
    const named = found.map((problem) => `${problem.line} ${problem.message.split(":")[0]}`);
    expect(named).toEqual([
      '3 "Open the file and add" tells the learner to write code',
      '5 "write the" tells the learner to write code',
      '11 "implement" tells the learner to write code',
      '11 "edit the file" tells the learner to write code',
      '11 "type this code" tells the learner to write code',
    ]);
  });
});
