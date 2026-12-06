// The workflow graph checks: a bad graph is refused before any stage runs.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseGates, parseGovernance, parseWorkflow } from "../schema";

const templates = join(import.meta.dir, "..", "templates");
const template = (name: string) => JSON.parse(readFileSync(join(templates, name), "utf8"));

function workflowWith(change: (workflow: ReturnType<typeof template>) => void) {
  const workflow = template("workflows.json");
  change(workflow);
  return parseWorkflow(workflow);
}

describe("templates", () => {
  test("all three templates are valid", () => {
    expect(parseWorkflow(template("workflows.json")).ok).toBe(true);
    expect(parseGovernance(template("governance.json")).ok).toBe(true);
    expect(parseGates(template("gates.json")).ok).toBe(true);
  });
});

describe("parseWorkflow", () => {
  test("a loop with no maxRounds is refused", () => {
    const parsed = workflowWith((workflow) => {
      delete workflow.edges.find((edge: { on: string }) => edge.on === "red").maxRounds;
    });
    expect(parsed).toEqual({
      ok: false,
      why: "edge verify --red--> build is a loop with no maxRounds, so it could run forever",
    });
  });

  test("an edge to a stage that does not exist is refused", () => {
    const parsed = workflowWith((workflow) => {
      workflow.edges.find((edge: { on: string }) => edge.on === "red").to = "rebuild";
    });
    expect(parsed).toEqual({
      ok: false,
      why: "edge verify --red--> rebuild ends nowhere: no stage rebuild",
    });
  });

  test("a verify stage with no red edge is refused", () => {
    const parsed = workflowWith((workflow) => {
      workflow.edges = workflow.edges.filter((edge: { on: string }) => edge.on !== "red");
    });
    expect(parsed).toEqual({
      ok: false,
      why: "stage verify has no red edge, so a RED result would end nowhere",
    });
  });

  test("a stage that reads something its previous stage did not write is refused", () => {
    const parsed = workflowWith((workflow) => {
      workflow.stages[1].input = "notes.md";
    });
    expect(parsed).toEqual({
      ok: false,
      why: "stage spec reads notes.md, but triage writes triage.json",
    });
  });

  test("the end state must be needs_human", () => {
    const parsed = workflowWith((workflow) => {
      workflow.terminal = "done";
    });
    expect(parsed.ok).toBe(false);
  });
});
