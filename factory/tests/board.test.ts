// The board reads run folders and puts each run in one column.
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { columnOf, createBoard, stateAfter } from "../board";
import type { RunState } from "../schema";
import { write } from "./fixture";

let root = "";
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "factory-board-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function saveRun(id: string, change: Partial<RunState>): void {
  const state: RunState = {
    id,
    state: "running",
    stage: "build",
    reason: "",
    mode: "replay",
    rounds: {},
    history: [],
    approvals: [],
    resumeAt: null,
    question: null,
    updatedAt: "2026-12-06T10:00:00.000Z",
    ...change,
  };
  write(root, `.ai-sdlc/runs/${id}/state.json`, JSON.stringify(state));
}

describe("board", () => {
  test("GET /api/runs puts each run in its column and shows the question", async () => {
    saveRun("ILI-1", { stage: "build" });
    saveRun("ILI-2", { stage: "verify" });
    saveRun("ILI-3", {
      state: "needs_human",
      stage: "verify",
      reason: "verify RED",
      question: "What should build do differently next time?",
    });
    saveRun("ILI-4", { state: "draft_pr", stage: "pr" });
    saveRun("ILI-5", { state: "queued", stage: "triage" });
    saveRun("ILI-6", { stage: "triage" });
    const response = await createBoard(root).request("/api/runs");
    expect(response.status).toBe(200);
    const runs = (await response.json()) as { id: string; column: string; question: string }[];
    expect(runs.map((run) => `${run.id} ${run.column}`)).toEqual([
      "ILI-1 Building",
      "ILI-2 Verifying",
      "ILI-3 Needs you",
      "ILI-4 Done",
      "ILI-5 Queued",
      "ILI-6 Triage",
    ]);
    expect(runs[2].question).toBe("What should build do differently next time?");
  });

  test("no runs folder gives an empty list", async () => {
    const response = await createBoard(root).request("/api/runs");
    expect(await response.json()).toEqual([]);
  });

  test("the page has the six columns", async () => {
    const page = await (await createBoard(root).request("/")).text();
    expect(page).toContain('["Queued","Triage","Building","Verifying","Needs you","Done"]');
  });
});

describe("stateAfter draws a saved run one step at a time", () => {
  const recorded = JSON.parse(
    readFileSync(join(import.meta.dir, "../../finished/recordings/ILI-107/state.json"), "utf8"),
  ) as RunState;

  test("after triage the run is in the Triage column, working on the spec", () => {
    const step = stateAfter(recorded, { after: "triage", next: "spec" });
    expect(columnOf(step)).toBe("Triage");
    expect(step.history.map((record) => record.stage)).toEqual(["triage"]);
  });

  test("after the spec it waits for plan approval, which is not yet given", () => {
    const step = stateAfter(recorded, { after: "spec", next: "build", gate: "plan-approval" });
    expect(columnOf(step)).toBe("Needs you");
    expect(step.reason).toBe("waiting for plan-approval");
    expect(step.approvals).toEqual([]);
  });

  test("after the build it is verifying, and the end is the saved run itself", () => {
    expect(columnOf(stateAfter(recorded, { after: "build", next: "verify" }))).toBe("Verifying");
    expect(stateAfter(recorded, { after: "pr" })).toBe(recorded);
  });

  test("a stage the run never finished is an error", () => {
    expect(() => stateAfter(recorded, { after: "deploy" })).toThrow("never finished deploy");
  });
});
