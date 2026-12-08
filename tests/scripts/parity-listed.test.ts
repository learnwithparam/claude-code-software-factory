// The engine's command list is checked against truth and against the checkpoint.
import { expect, test } from "bun:test";
import { listedProblem } from "../../scripts/parity/listed";

test("a command truth does not know fails", () => {
  expect(listedProblem(["bogus"], "08")).toContain("lists bogus");
});

test("from 06 the engine must list filter", () => {
  expect(listedProblem([], "06")).toContain("must list filter");
  expect(listedProblem(["filter"], "06")).toBeNull();
});

test("before 06 an engine with no commands is right", () => {
  expect(listedProblem([], "05")).toBeNull();
});
