// The no-fakes scan names each skipped test, mocked route and fixed sleep, and passes clean tests.
// The bad examples live in fixtures/no-fakes as .txt files, so no test runner picks them up.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fakesIn, isTestFile } from "../../scripts/no-fakes";
import { ROOT } from "../../scripts/structure";

const folder = join(ROOT, "fixtures", "no-fakes");
const read = (name: string) => readFileSync(join(folder, name), "utf8");
const messages = (path: string, name: string) =>
  fakesIn(path, read(name)).map((problem) => `${problem.line} ${problem.message}`);

describe("no fakes", () => {
  test("a clean test passes", () => {
    expect(fakesIn("tests/clean.test.ts", read("clean.test.ts.txt"))).toEqual([]);
  });

  test("skipped, focused and todo tests are named", () => {
    expect(messages("services/api/tests/board.test.ts", "skipped.test.ts.txt")).toEqual([
      "1 a skipped, focused or todo test",
      "2 a skipped, focused or todo test",
      "3 a skipped, focused or todo test",
    ]);
  });

  test("the same lines in a holdout fail too", () => {
    expect(messages("holdout/ILI-102/race.ts", "skipped.test.ts.txt").length).toBe(3);
  });

  test("a mocked route and a fixed sleep under e2e/ are named", () => {
    expect(messages("e2e/board.spec.ts", "board.spec.ts.txt")).toEqual([
      "1 page.route mocks the network: test the real api",
      "2 waitForTimeout is a fixed sleep: wait for what you see",
    ]);
  });

  test("a Rust ignore attribute is named", () => {
    expect(messages("crates/ilinear-engine/src/filter.rs", "engine.rs.txt")).toEqual([
      "2 a Rust ignore attribute: run the test or delete it",
    ]);
  });

  test("a test that runs only sometimes is named, and so is a skip on the next line", () => {
    expect(messages("tests/x.test.ts", "conditional.test.ts.txt")).toEqual([
      "1 a test that runs only sometimes",
      "2 a test that runs only sometimes",
      "3 a test that runs only sometimes",
      "4 a test that runs only sometimes",
      "6 a skipped, focused or todo test",
    ]);
  });

  test("a hidden test that returns before its first expect is named (the old ILI-113 AC-1)", () => {
    expect(messages("holdout/ILI-113/typed-routes.test.ts", "early-return.test.ts.txt")).toEqual([
      "3 a hidden test that returns before its first expect passes without testing",
    ]);
    expect(messages("tests/x.test.ts", "early-return.test.ts.txt")).toEqual([]);
  });

  test("app code is not a test file, so it is not scanned", () => {
    expect(isTestFile("services/api/src/app.ts")).toBe(false);
    expect(fakesIn("apps/web/src/list.ts", read("skipped.test.ts.txt"))).toEqual([]);
  });
});
