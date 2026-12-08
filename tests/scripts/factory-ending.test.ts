// Step 25's judge of a replay's last line, on canned outputs. No replay runs here.
import { expect, test } from "bun:test";
import { endingProblem } from "../../scripts/factory-ending";

const WALK = [
  "| Tag | Fails before | Passes at | Factory replay stops at |",
  "|---|---|---|---|",
  "| checkpoint/06-subagents | yes | yes | build |",
].join("\n");

test("a replay that stops at build on 08 fails", () => {
  expect(endingProblem("08", "stopped at build: fast-tests RED", 1, WALK)).toContain(
    "must reach draft_pr",
  );
});

test("a replay that reaches draft_pr on 08 passes", () => {
  expect(endingProblem("08", "factory: ILI-107 reached draft_pr", 0, WALK)).toBeNull();
});

test("on 06 a stop passes only at the stage the walk doc names", () => {
  expect(endingProblem("06", "stopped at build: no recording", 1, WALK)).toBeNull();
  expect(endingProblem("06", "stopped at triage: no recording", 1, WALK)).toContain(
    "must stop at build",
  );
});

test("a checkpoint the walk doc does not list fails", () => {
  expect(endingProblem("03", "stopped at spec: x", 1, WALK)).toContain("has no");
});
