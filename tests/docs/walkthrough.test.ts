// The walkthrough shows the factory board after each step of the run, in the order they happened.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../../scripts/structure";
import { BOARD_STEPS } from "../../scripts/walkthrough-steps";

export function boardPictures(page: string): string[] {
  return [...page.matchAll(/!\[[^\]]+\]\(images\/(factory-[\w-]+\.png)\)/g)].map((hit) => hit[1]);
}

test("the walkthrough shows a board picture for every step, in run order", () => {
  const page = readFileSync(join(ROOT, "docs", "walkthrough.md"), "utf8");
  expect(boardPictures(page)).toEqual(BOARD_STEPS.map((step) => step.image));
});
