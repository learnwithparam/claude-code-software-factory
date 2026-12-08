// The end state the 01 page quotes is the line the factory step accepts at checkpoint 08.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { endingProblem } from "../../scripts/factory-ending";
import { ROOT } from "../../scripts/structure";

// The text block right after "The last line it prints is the end state".
export function quotedEndState(page: string): string {
  const after = page.split("The last line it prints is the end state")[1] ?? "";
  return after.match(/```text\n([^\n]*)\n```/)?.[1] ?? "";
}

test("the 01 page quotes the replay line that step 25 accepts at 08", () => {
  const page = readFileSync(join(ROOT, "docs/learner/01-blueprint.md"), "utf8");
  const line = quotedEndState(page);
  expect(line).not.toBe("");
  expect(endingProblem("08", line, 0, "")).toBeNull();
});
