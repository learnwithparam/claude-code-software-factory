// bun scripts/no-fakes.ts: no test passes by not running, and no UI test fakes the network.
// - In any test or holdout file: a skipped, focused or todo test, or a Rust #[ignore].
// - Under e2e/: page.route (a mocked network) or waitForTimeout (a fixed sleep as a wait).
// Whole key-shaped strings are caught by tests/repo.test.ts, which bun run check already runs,
// so this file does not scan for them a second time.
// fixtures/ holds bad examples on purpose and is left out of the real scan.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./structure";

type Rule = { pattern: RegExp; says: string };

const SKIPPED_TESTS: Rule[] = [
  // Covers test.skip(, it.only.each(, describe.todo( and the same on any other name.
  { pattern: /\.(?:skip|only|todo)\b[(.]/, says: "a skipped, focused or todo test" },
  { pattern: /#\[ignore\]/, says: "a Rust ignore attribute: run the test or delete it" },
];

const FAKE_BROWSER: Rule[] = [
  { pattern: /\bpage\.route\(/, says: "page.route mocks the network: test the real api" },
  { pattern: /\bwaitForTimeout\(/, says: "waitForTimeout is a fixed sleep: wait for what you see" },
];

export type Problem = { file: string; line: number; message: string };

export function isTestFile(path: string): boolean {
  if (/(^|\/)(holdout|e2e|tests)\//.test(path)) return true;
  return /\.(test|spec)\.[jt]sx?$/.test(path) || path.endsWith(".rs");
}

export function rulesFor(path: string): Rule[] {
  const rules = isTestFile(path) ? [...SKIPPED_TESTS] : [];
  if (/(^|\/)e2e\//.test(path)) rules.push(...FAKE_BROWSER);
  return rules;
}

export function fakesIn(path: string, text: string): Problem[] {
  const rules = rulesFor(path);
  const problems: Problem[] = [];
  for (const [index, line] of text.split("\n").entries()) {
    const broken = rules.filter((rule) => rule.pattern.test(line));
    for (const rule of broken) problems.push({ file: path, line: index + 1, message: rule.says });
  }
  return problems;
}

function trackedFiles(): string[] {
  const listed = Bun.spawnSync(["git", "ls-files", "-co", "--exclude-standard"], { cwd: ROOT });
  const files = listed.stdout.toString().split("\n").filter(Boolean);
  return files.filter((file) => !file.startsWith("fixtures/") && !file.includes("node_modules"));
}

if (import.meta.main) {
  const files = trackedFiles().filter((file) => rulesFor(file).length > 0);
  const readable = files.filter((file) => existsSync(join(ROOT, file)));
  const problems = readable.flatMap((file) => {
    return fakesIn(file, readFileSync(join(ROOT, file), "utf8"));
  });
  for (const problem of problems) {
    console.error(`${problem.file}:${problem.line}: ${problem.message}`);
  }
  if (problems.length > 0) {
    console.error(
      `no-fakes: ${problems.length} fakes. Each test must run and test the real thing.`,
    );
    process.exit(1);
  }
  console.log(`no-fakes: ${readable.length} test files run for real.`);
  console.log("no-fakes: key-shaped strings are checked by tests/repo.test.ts in the test step.");
}
