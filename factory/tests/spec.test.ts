// checkSpec on spec text, and the check-spec command on the broken fixture and a run folder.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkSpec, SPEC_SECTIONS } from "../spec";
import { SPEC } from "./fixture";

const repo = join(import.meta.dir, "..", "..");
const brokenSpec = join(repo, "fixtures", "specs", "broken-spec.md");
const ticket105 = join(repo, "backlog", "ILI-105.md");
const ACS = ["AC-1", "AC-2"];
const SECOND_LINE = "AC-2: Hidden for closed issues. Test: apps/web/src/badge.test.ts";
const withSecondLine = (line: string) => SPEC.replace(SECOND_LINE, line);

function checkSpecCommand(args: string[]) {
  const command = ["bun", "run", "check-spec", ...args];
  const done = Bun.spawnSync(command, { cwd: repo, stdout: "pipe", stderr: "pipe" });
  return { code: done.exitCode, output: done.stdout.toString().trim() };
}

describe("checkSpec", () => {
  test("a spec with every section and a test per AC passes", () => {
    expect(checkSpec(SPEC, ACS)).toEqual([]);
  });

  test("a reply with text before the title is named, as in a denied write", () => {
    const spec = `I couldn't write spec.md.\n\n${SPEC}`;
    expect(checkSpec(spec, ACS)).toEqual([
      `spec must open with its "# " title, not "I couldn't write spec.md."`,
    ]);
  });

  test("an AC whose line names no test is named", () => {
    expect(checkSpec(withSecondLine("AC-2: Hidden"), ACS)).toEqual(["AC-2 names no test"]);
  });

  test("an AC with no acceptance line is named", () => {
    expect(checkSpec(SPEC, [...ACS, "AC-3"])).toEqual(["AC-3 has no acceptance line"]);
  });

  test("a test that is not a .test.ts or .spec.ts path is named", () => {
    const spec = withSecondLine("AC-2: Hidden. Test: by hand");
    expect(checkSpec(spec, ACS)).toEqual([
      'AC-2 names "by hand", which is not a .test.ts or .spec.ts path',
    ]);
  });

  test("a Playwright spec under e2e counts as a test", () => {
    expect(checkSpec(withSecondLine("AC-2: Hidden. Test: e2e/specs/palette.spec.ts"), ACS)).toEqual(
      [],
    );
  });

  test("a test named outside the Acceptance section does not count", () => {
    const notes = "\n## Notes\n\n- AC-2 Test: apps/web/src/badge.test.ts\n";
    const spec = `${withSecondLine("AC-2: Hidden")}${notes}`;
    expect(checkSpec(spec, ACS)).toEqual(["AC-2 names no test"]);
  });

  test("each missing section is named", () => {
    const spec = SPEC.replace("## Non-goals", "## Out of scope").replace(
      "## Assumptions",
      "## Notes",
    );
    expect(checkSpec(spec, ACS)).toEqual([
      'spec has no "## Non-goals" section',
      'spec has no "## Assumptions" section',
    ]);
  });

  test("a spec with no Acceptance section names every AC", () => {
    expect(checkSpec("# Spec\n\n## Non-goals\n\n## Assumptions\n", ACS)).toEqual([
      'spec has no "## Acceptance" section',
      "AC-1 has no acceptance line",
      "AC-2 has no acceptance line",
    ]);
  });
});

describe("check-spec command", () => {
  let runs = "";
  beforeAll(() => {
    runs = mkdtempSync(join(tmpdir(), "factory-check-spec-"));
  });
  afterAll(() => rmSync(runs, { recursive: true, force: true }));

  test("the broken fixture prints its problem and exits 1", () => {
    expect(checkSpecCommand([brokenSpec, ticket105])).toEqual({
      code: 1,
      output: "AC-2 names no test",
    });
  });

  test("with no ticket file the id comes from the run folder name", () => {
    const runDir = join(runs, "ILI-105");
    mkdirSync(runDir, { recursive: true });
    const spec = join(runDir, "spec.md");
    const fixed = readFileSync(brokenSpec, "utf8").replace(
      "sets readAt",
      "sets readAt. Test: services/api/tests/inbox.test.ts",
    );
    writeFileSync(spec, fixed);
    expect(checkSpecCommand([spec])).toEqual({ code: 0, output: "check-spec: ok" });
  });

  test("a folder name that is not a ticket id is refused", () => {
    expect(checkSpecCommand([brokenSpec])).toEqual({
      code: 1,
      output: 'no ticket file given, and the folder name "specs" is not a ticket id',
    });
  });
});

// The spec writer cannot run check-spec (the planner has no Bash), so the skill must state
// every rule checkSpec enforces. A cloud run of ILI-107 parked on a missing title this way.
test("the grill-and-spec skill names the title line and every section checkSpec wants", () => {
  const skill = readFileSync(join(repo, ".claude/skills/grill-and-spec/SKILL.md"), "utf8");
  expect(skill).toContain("Open with one title line: `# $ARGUMENTS: ");
  for (const heading of SPEC_SECTIONS) expect(skill).toContain(`\`## ${heading}\``);
});
