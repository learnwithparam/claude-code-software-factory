// A block a learner page quotes as real output must come from the saved run it names.
// Each block under "<!-- from: <path> -->" has every non-blank line inside that file.
import { expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../../scripts/structure";

const QUOTE = /<!-- from: (\S+) -->\n```\w*\n([\s\S]*?)\n```/g;

// One problem per quoted line that is not in its source file.
export function quoteProblems(page: string, text: string, root: string): string[] {
  const problems: string[] = [];
  for (const match of text.matchAll(QUOTE)) {
    const source = match[1] ?? "";
    const path = join(root, source);
    if (!existsSync(path)) {
      problems.push(`${page}: quotes ${source}, which does not exist`);
      continue;
    }
    const saved = readFileSync(path, "utf8").replaceAll("\\n", "\n").replaceAll('\\"', '"');
    const lines = (match[2] ?? "").split("\n").filter((line) => line.trim() !== "");
    for (const line of lines) {
      if (!saved.includes(line)) problems.push(`${page}: "${line}" is not in ${source}`);
    }
  }
  return problems;
}

test("a quoted line that is not in its source file is named", () => {
  const page = "<!-- from: package.json -->\n```text\nthis line is made up\n```\n";
  expect(quoteProblems("x.md", page, ROOT)).toEqual([
    'x.md: "this line is made up" is not in package.json',
  ]);
});

test("every quoted block on the learner pages is in the run it names", () => {
  const folder = join(ROOT, "docs/learner");
  const pages = readdirSync(folder).filter((name) => name.endsWith(".md"));
  const problems = pages.flatMap((name) =>
    quoteProblems(name, readFileSync(join(folder, name), "utf8"), ROOT),
  );
  expect(problems).toEqual([]);
});

// The walkthrough follows ILI-107 from issue to PR, one saved handoff file per step.
const HANDOFFS = ["triage.json", "spec.md", "build.md", "evidence.json", "review.md", "pr-body.md"];

test("the walkthrough quotes every ILI-107 handoff file from the saved run", () => {
  const path = join(ROOT, "docs/walkthrough.md");
  expect(existsSync(path)).toBe(true);
  const text = existsSync(path) ? readFileSync(path, "utf8") : "";
  const sources = [...text.matchAll(QUOTE)].map((match) => match[1] ?? "");
  const missing = HANDOFFS.filter(
    (name) => !sources.includes(`finished/recordings/ILI-107/${name}`),
  );
  expect(missing).toEqual([]);
  expect(quoteProblems("walkthrough.md", text, ROOT)).toEqual([]);
});
