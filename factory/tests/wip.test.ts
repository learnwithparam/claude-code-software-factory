// The WIP limit online and offline, and the fresh base the build stage needs. No model runs.
import { afterEach, beforeEach, expect, test } from "bun:test";
import { chmodSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { StageRequest } from "../executors";
import { git } from "../git";
import { runTicket } from "../run";
import { wipRefusal } from "../wip";
import {
  commitFile,
  makeRepo,
  options,
  removeRepo,
  scriptedExecutor,
  stagesOf,
  write,
} from "./fixture";

let scratch = "";
beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), "wip-"));
});
afterEach(() => rmSync(scratch, { recursive: true, force: true }));

// A stand-in gh that prints what a real `gh pr list --json number` prints for count PRs.
function fakeGh(count: number, exitCode = 0): string {
  const numbers = Array.from({ length: count }, (_, index) => `{"number":${index + 1}}`);
  const path = join(scratch, "gh");
  write(scratch, "gh", `#!/bin/sh\necho '[${numbers.join(",")}]'\nexit ${exitCode}\n`);
  chmodSync(path, 0o755);
  return path;
}

function localRun(id: string, state: string): void {
  const run = {
    id,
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
  write(scratch, `runs/${id}/state.json`, JSON.stringify(run));
}

test("online, three open factory PRs refuse a fourth run", () => {
  const check = { limit: 3, offline: false, runsDir: join(scratch, "runs"), gh: fakeGh(3) };
  expect(wipRefusal(check)).toBe("3 factory PRs are open and the limit is 3: finish one first");
  expect(wipRefusal({ ...check, gh: fakeGh(2) })).toBeNull();
});

test("online, a gh that cannot answer refuses the run instead of guessing", () => {
  const check = { limit: 3, offline: false, runsDir: scratch, gh: fakeGh(0, 1) };
  expect(wipRefusal(check)).toContain("could not count open factory PRs with gh");
});

test("offline, three open runs refuse a fourth", () => {
  for (const id of ["ILI-101", "ILI-102", "ILI-105"]) localRun(id, "draft_pr");
  const check = { limit: 3, offline: true, runsDir: join(scratch, "runs") };
  const refused = "3 factory runs wait at a draft PR here and the limit is 3: finish one first";
  expect(wipRefusal(check)).toBe(refused);
});

test("offline, a parked or approved run does not count against the limit", () => {
  localRun("ILI-101", "draft_pr");
  localRun("ILI-102", "stale");
  localRun("ILI-105", "needs_human");
  localRun("ILI-107", "approved");
  expect(wipRefusal({ limit: 3, offline: true, runsDir: join(scratch, "runs") })).toBeNull();
});

test("the build stage refuses a stale base and parks with a rebase question", async () => {
  const root = makeRepo();
  try {
    const calls: StageRequest[] = [];
    const executor = scriptedExecutor({ builds: ["ready"] }, calls);
    await runTicket(options(root, executor));
    git(root, "checkout", "-q", "main");
    commitFile(root, "src/other.txt", "someone else merged first\n");
    git(root, "checkout", "-q", "factory/ILI-900");
    const end = await runTicket({ ...options(root, executor), approve: ["plan-approval"] });
    expect(end.state?.state).toBe("needs_human");
    expect(end.state?.reason).toBe("base is stale: main moved, run git pull --rebase");
    expect(stagesOf(end)).toEqual(["triage:done", "spec:done", "build:parked"]);
    expect(calls.map((call) => call.stage.id)).toEqual(["triage", "spec"]);
    git(root, "rebase", "-q", "main");
    const rebased = await runTicket({ ...options(root, executor), approve: ["plan-approval"] });
    expect(rebased.state?.state).toBe("draft_pr");
  } finally {
    removeRepo(root);
  }
});
