// check-pr-body against fixture run folders, and the body the runner writes.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkRunFolder } from "../check-pr-body";
import { bullets, sectionLines, testsFromSpec } from "../pr-body";
import { SPEC } from "./fixture";

const fixtures = join(import.meta.dir, "fixtures", "pr-body");
let root = "";
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "factory-pr-body-"));
  cpSync(join(import.meta.dir, "..", "templates"), join(root, ".ai-sdlc"), { recursive: true });
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

const check = (name: string) => checkRunFolder(join(fixtures, name), root);

describe("check-pr-body", () => {
  test("a body with a test per line and the right hotspots passes", () => {
    expect(check("good")).toEqual([]);
  });

  test("an acceptance line with no test fails", () => {
    expect(check("no-test")).toEqual(["AC-2 has no passing test listed"]);
  });

  test("a hotspot list that leaves out a medium file fails", () => {
    expect(check("missing-hotspot")).toEqual([
      "hotspots leave out apps/web/src/badge.ts, which risk rates medium or higher",
    ]);
  });

  test("a missing section is named", () => {
    expect(check("no-section")).toEqual(['pr-body.md has no "## Assumptions" section']);
  });

  test("the command line prints PASS or FAIL", () => {
    const script = join(import.meta.dir, "..", "check-pr-body.ts");
    const passed = Bun.spawnSync(["bun", script, join(fixtures, "good"), "--root", root]);
    expect(passed.stdout.toString()).toBe(
      "PASS pr-body.md: every acceptance line has a passing test; hotspots match risk\n",
    );
    const failed = Bun.spawnSync(["bun", script, join(fixtures, "no-test"), "--root", root]);
    expect(failed.stdout.toString()).toBe("FAIL AC-2 has no passing test listed\n");
    expect(failed.exitCode).toBe(1);
  });

  test("tests are read from the spec's acceptance lines", () => {
    expect([...testsFromSpec(SPEC)]).toEqual([
      ["AC-1", "apps/web/src/badge.test.ts"],
      ["AC-2", "apps/web/src/badge.test.ts"],
    ]);
  });
});

test("a numbered list of assumptions reaches the PR body, like a bulleted one", () => {
  const spec = [
    "## Assumptions",
    "",
    "Why these exist.",
    "",
    "1. Same filter.",
    "2. A 400 on a bad filter.",
    "- Rows by number.",
  ].join("\n");
  expect(bullets(sectionLines(spec, "Assumptions"))).toEqual([
    "Same filter.",
    "A 400 on a bad filter.",
    "Rows by number.",
  ]);
});
