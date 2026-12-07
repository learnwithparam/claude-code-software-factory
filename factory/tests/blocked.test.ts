// A ticket with blocked_by waits until its blocker reached a PR. No model runs.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { StageRequest } from "../executors";
import { git } from "../git";
import { runTicket } from "../run";
import { makeRepo, options, removeRepo, scriptedExecutor, TICKET, write } from "./fixture";

// Adds "blocked_by: ILI-899" to the fixture ticket and commits it.
function blockTicket(root: string): void {
  const path = `backlog/${TICKET}.md`;
  const text = readFileSync(join(root, path), "utf8");
  write(root, path, text.replace("type: feature", "type: feature\nblocked_by: ILI-899"));
  git(root, "commit", "-qam", "block on ILI-899");
}

function blockerAt(root: string, state: string): void {
  const run = {
    id: "ILI-899",
    state,
    stage: "pr",
    reason: "",
    mode: "live",
    rounds: {},
    history: [],
    approvals: [],
    resumeAt: null,
    question: null,
    updatedAt: "2026-12-07T00:00:00.000Z",
  };
  write(root, ".ai-sdlc/runs/ILI-899/state.json", JSON.stringify(run));
}

test("a ticket blocked by a ticket with no PR yet is refused before any stage", async () => {
  const root = makeRepo();
  try {
    blockTicket(root);
    const calls: StageRequest[] = [];
    const end = await runTicket(options(root, scriptedExecutor({ builds: ["ready"] }, calls)));
    expect(end.line).toBe(`refused: ${TICKET} is blocked by ILI-899`);
    expect(end.code).toBe(1);
    expect(calls).toEqual([]);
    blockerAt(root, "needs_human");
    const parked = await runTicket(options(root, scriptedExecutor({ builds: ["ready"] }, calls)));
    expect(parked.line).toBe(`refused: ${TICKET} is blocked by ILI-899`);
  } finally {
    removeRepo(root);
  }
});

test("once the blocker reached a draft PR, the blocked ticket runs", async () => {
  const root = makeRepo();
  try {
    blockTicket(root);
    blockerAt(root, "draft_pr");
    const calls: StageRequest[] = [];
    const end = await runTicket(options(root, scriptedExecutor({ builds: ["ready"] }, calls)));
    expect(end.line).not.toContain("blocked by");
    expect(calls.map((call) => call.stage.id)[0]).toBe("triage");
  } finally {
    removeRepo(root);
  }
});
