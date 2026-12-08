// The board reads run folders and puts each run in one column.
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type BoardRun, columnOf, createBoard, stateAfter } from "../board";
import { buildDemoRoot } from "../board-demo";
import { readState } from "../run";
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
      "ILI-4 PR open",
      "ILI-5 Queued",
      "ILI-6 Triage",
    ]);
    expect(runs[2].question).toBe("What should build do differently next time?");
  });

  test("no runs folder gives an empty list", async () => {
    const response = await createBoard(root).request("/api/runs");
    expect(await response.json()).toEqual([]);
  });

  test("the page has a column per stage, with the two human gates", async () => {
    const page = await (await createBoard(root).request("/")).text();
    const columns =
      '["Queued","Triage","Plan approval","Building","Verifying","Needs you","PR open","Approved"]';
    expect(page).toContain(columns);
  });

  test("a card carries the ticket title, triage type and risk, spend and evidence", async () => {
    write(root, "backlog/ILI-7.md", "---\nid: ILI-7\ntitle: Export issues to CSV\n---\n");
    saveRun("ILI-7", { state: "draft_pr", stage: "pr" });
    const runDir = ".ai-sdlc/runs/ILI-7";
    write(root, `${runDir}/triage.json`, JSON.stringify({ type: "feature", risk: "medium" }));
    const result = (cost: number) => JSON.stringify({ type: "result", total_cost_usd: cost });
    write(root, `${runDir}/build.jsonl`, `${result(0.25)}\n${result(0.5)}\n`);
    const evidence = { status: "GREEN", head: "8ff5d90e33", gates: ["holdout"] };
    write(root, `${runDir}/evidence.json`, JSON.stringify(evidence));
    const [run] = (await (await createBoard(root).request("/api/runs")).json()) as BoardRun[];
    expect([run.title, run.type, run.risk, run.spend]).toEqual([
      "Export issues to CSV",
      "feature",
      "medium",
      0.75,
    ]);
    expect(run.evidence).toEqual({ ...evidence, base: "", failed: "", files: [] });
    expect(run.stages).toEqual([{ stage: "build", turns: 0, seconds: 0, spend: 0.5 }]);
  });

  test("a run page serves only the listed run files", async () => {
    saveRun("ILI-1", {});
    write(root, ".ai-sdlc/runs/ILI-1/spec.md", "# Spec");
    const board = createBoard(root);
    const detail = (await (await board.request("/api/runs/ILI-1")).json()) as { files: string[] };
    expect(detail.files).toEqual(["spec.md"]);
    expect(await (await board.request("/api/runs/ILI-1/files/spec.md")).text()).toBe("# Spec");
    expect((await board.request("/api/runs/ILI-1/files/state.json")).status).toBe(404);
  });
});

describe("the full run page", () => {
  test("a link to a run, the inbox or the board serves the page itself", async () => {
    const board = createBoard(root);
    for (const path of ["/", "/inbox", "/runs/ILI-107"]) {
      const response = await board.request(path);
      expect([path, response.status]).toEqual([path, 200]);
      expect(await response.text()).toContain('id="view-run"');
    }
  });

  test("back and forward move between runs through the browser history", async () => {
    const page = await (await createBoard(root).request("/runs/ILI-107")).text();
    expect(page).toContain("history.pushState");
    expect(page).toContain('addEventListener("popstate"');
  });

  test("the demo freezes ILI-115 at its red verify, with that round's own evidence", async () => {
    expect(buildDemoRoot(root)).toEqual(["ILI-102", "ILI-115", "ILI-107"]);
    const runs = (await (await createBoard(root).request("/api/runs")).json()) as BoardRun[];
    const red = runs.find((run) => run.id === "ILI-115");
    expect([red?.column, red?.evidence?.status, red?.evidence?.failed]).toEqual([
      "Building",
      "RED",
      "holdout",
    ]);
    const plan = runs.find((run) => run.id === "ILI-102");
    expect(plan?.column).toBe("Plan approval");
    const runDir = join(root, ".ai-sdlc/runs/ILI-102");
    expect(existsSync(join(runDir, "spec.md"))).toBe(true);
    expect(existsSync(join(runDir, "change.diff"))).toBe(false);
  });
});

describe("approvals need a real sign-in", () => {
  const waitingForPlan: Partial<RunState> = {
    state: "needs_human",
    stage: "spec",
    reason: "waiting for plan-approval",
    resumeAt: "build",
  };

  async function signIn(board: ReturnType<typeof createBoard>, token: string): Promise<string> {
    const response = await board.request(`/signin?token=${token}`);
    return (response.headers.get("set-cookie") ?? "").split(";")[0];
  }

  test("an action without the sign-in cookie is refused and changes nothing", async () => {
    saveRun("ILI-5", waitingForPlan);
    const board = createBoard(root, { token: "right", approver: "Ada" });
    const response = await board.request("/api/runs/ILI-5/approve-plan", { method: "POST" });
    expect(response.status).toBe(401);
    expect(readState(join(root, ".ai-sdlc/runs/ILI-5"))?.approvals).toEqual([]);
  });

  test("a wrong token gives no session", async () => {
    const board = createBoard(root, { token: "right", approver: "Ada" });
    expect((await board.request("/signin?token=wrong")).status).toBe(401);
    expect(await signIn(board, "wrong")).toBe("");
  });

  test("a signed-in approval saves the signer's name and the run leaves the gate", async () => {
    saveRun("ILI-5", waitingForPlan);
    const board = createBoard(root, { token: "right", approver: "Ada" });
    const cookie = await signIn(board, "right");
    const init = { method: "POST", headers: { cookie } };
    const response = await board.request("/api/runs/ILI-5/approve-plan", init);
    expect(response.status).toBe(200);
    const [approval] = readState(join(root, ".ai-sdlc/runs/ILI-5"))?.approvals ?? [];
    expect([approval.gate, approval.by]).toEqual(["plan-approval", "Ada"]);
  });

  test("approve merge passes the board's merge check through, refusal and all", async () => {
    saveRun("ILI-4", { state: "draft_pr", stage: "pr" });
    const refuse = () => ({ line: "stale: rebase and re-verify", code: 1 });
    const board = createBoard(root, { token: "right", merge: refuse });
    const cookie = await signIn(board, "right");
    const init = { method: "POST", headers: { cookie } };
    const response = await board.request("/api/runs/ILI-4/approve-merge", init);
    expect(response.status).toBe(409);
    expect(((await response.json()) as { line: string }).line).toContain("stale");
  });

  test("a signed-in hint is saved for the next try", async () => {
    saveRun("ILI-3", { state: "needs_human", reason: "verify RED" });
    const board = createBoard(root, { token: "right" });
    const cookie = await signIn(board, "right");
    const headers = { cookie, "content-type": "application/json" };
    const body = JSON.stringify({ hint: "use the board filter" });
    await board.request("/api/runs/ILI-3/steer", { method: "POST", headers, body });
    const hints = readFileSync(join(root, ".ai-sdlc/runs/ILI-3/hints.md"), "utf8");
    expect(hints).toContain("use the board filter");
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
    expect(columnOf(step)).toBe("Plan approval");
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
