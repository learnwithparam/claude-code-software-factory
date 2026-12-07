// The gates and capstone pages each teach a two-minute review on a real saved PR body.
import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ROOT } from "../../scripts/structure";

const LINK = /\[[^\]]*pull request body\]\(([^)]+pr-body\.md)\)/;

function drillProblem(page: string): string | null {
  const path = join(ROOT, "docs/learner", page);
  const text = readFileSync(path, "utf8");
  const build = text.split("## Build it")[1]?.split("\n## ")[0] ?? "";
  if (!build.includes("### Two-minute review")) return `${page}: no Two-minute review in Build it`;
  const link = build.match(LINK)?.[1];
  if (!link) return `${page}: the review links no saved pr-body.md`;
  if (!existsSync(join(dirname(path), link))) return `${page}: ${link} does not exist`;
  return null;
}

test("the gates page teaches a two-minute review on a saved PR body", () => {
  expect(drillProblem("07-gates.md")).toBeNull();
});

test("the capstone page teaches the same review on its own PR body", () => {
  expect(drillProblem("08-capstone.md")).toBeNull();
});
