// Any Claude Code login works, a plan or an API key: no learner page or script tells anyone to drop a key.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { Glob } from "bun";
import { ROOT } from "../../scripts/structure";

const WORDING = /unset\s+ANTHROPIC_API_KEY/;

test("no learner page, script or README tells a learner to unset their key", () => {
  const files = [
    ...new Glob("docs/**/*.md").scanSync(ROOT),
    ...new Glob("scripts/**/*.ts").scanSync(ROOT),
    "README.md",
  ];
  expect(files.length).toBeGreaterThan(10);
  const hits = files.filter((file) => WORDING.test(readFileSync(`${ROOT}/${file}`, "utf8")));
  expect(hits).toEqual([]);
});
