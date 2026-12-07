// The state machine, driven by a scripted executor in a temp git repo. No model runs.
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { StageRequest } from "../executors";
import { git, headSha } from "../git";
import { approveMerge, runTicket, steer } from "../run";
import {
  commitFile,
  makeRepo,
  options,
  removeRepo,
  runFolder,
  SPEC,
  scriptedExecutor,
  stagesOf,
  TICKET,
} from "./fixture";

let root = "";
beforeEach(() => {
  root = makeRepo();
});
afterEach(() => removeRepo(root));

const read = (path: string) => readFileSync(join(runFolder(root), path), "utf8");
const approvedPlan = (executor: ReturnType<typeof scriptedExecutor>) => ({
  ...options(root, executor),
  approve: ["plan-approval" as const],
});

describe("runTicket", () => {
  test("happy path reaches draft_pr with a passing pr body", async () => {
    const calls: StageRequest[] = [];
    const end = await runTicket(approvedPlan(scriptedExecutor({ builds: ["ready"] }, calls)));
    expect(end.line).toBe(`factory: ${TICKET} reached draft_pr (.ai-sdlc/runs/${TICKET})`);
    expect(end.code).toBe(0);
    expect(end.state?.state).toBe("draft_pr");
    expect(stagesOf(end)).toEqual([
      "triage:done",
      "spec:done",
      "build:done",
      "verify:done",
      "review:done",
      "pr:done",
    ]);
    expect(calls.map((call) => call.stage.id)).toEqual(["triage", "spec", "build", "review"]);
    expect(read("pr-body.md")).toContain("| AC-1 | `apps/web/src/badge.test.ts` | pass |");
    expect(read("pr-body.md")).toContain("- `apps/web/src/feature.ts` (medium)");
    expect(read("pr-command.txt")).toStartWith("gh pr create --draft --label factory");
    expect(JSON.parse(read("evidence.json")).status).toBe("GREEN");
    expect(read("audit.jsonl")).toBe("");
  });

  test("stopAfter triage runs only triage, and a later run picks up at spec", async () => {
    const calls: StageRequest[] = [];
    const executor = scriptedExecutor({ builds: ["ready"] }, calls);
    const first = await runTicket({ ...approvedPlan(executor), stopAfter: "triage" });
    expect(first.line).toBe(`factory: ${TICKET} stopped after triage`);
    expect(first.code).toBe(0);
    expect(calls.map((call) => call.stage.id)).toEqual(["triage"]);
    const second = await runTicket(approvedPlan(executor));
    expect(second.state?.state).toBe("draft_pr");
    expect(calls.map((call) => call.stage.id)).toEqual(["triage", "spec", "build", "review"]);
  });

  test("a RED verify loops back to build and passes on round 2", async () => {
    const executor = scriptedExecutor({ builds: ["not yet", "ready"] });
    const end = await runTicket(approvedPlan(executor));
    expect(end.state?.state).toBe("draft_pr");
    expect(stagesOf(end)).toEqual([
      "triage:done",
      "spec:done",
      "build:done",
      "verify:red",
      "build:done",
      "verify:done",
      "review:done",
      "pr:done",
    ]);
    expect(read("round2/build.md")).toBe("built round 2\n");
    expect(JSON.parse(read("round1/evidence.json")).failed).toBe("fast-tests");
    // The log says why the gate failed, not only which gate.
    const why = "GATE fast-tests FAIL: src/feature.txt is not ready";
    expect(read("round1/verify.log")).toContain(why);
  });

  test("a RED verify after two build rounds parks in needs_human with blocker.md", async () => {
    const executor = scriptedExecutor({ builds: ["no", "still no"] });
    const end = await runTicket(approvedPlan(executor));
    const failure =
      "verify RED: gate fast-tests failed (SDLC_GATES status=RED type=feature failed=fast-tests)";
    expect(end.line).toBe(
      `stopped at verify: needs_human (${failure}), see .ai-sdlc/runs/${TICKET}/blocker.md`,
    );
    expect(end.code).toBe(1);
    expect(end.state?.state).toBe("needs_human");
    expect(end.state?.resumeAt).toBe("build");
    const blocker = read("blocker.md");
    expect(blocker).toContain("## What was tried");
    expect(blocker).toContain("- build, round 2: done");
    expect(blocker).toContain(
      "verify stayed red after 2 rounds of build. What should build do differently next time?",
    );
  });

  test("a parked run resumes at build with a hint and a fresh round count", async () => {
    await runTicket(approvedPlan(scriptedExecutor({ builds: ["no", "no"] })));
    expect(steer(root, TICKET, "write ready")).toBe(
      `hint saved for ${TICKET}; run it again to resume`,
    );
    const calls: StageRequest[] = [];
    const end = await runTicket(approvedPlan(scriptedExecutor({ builds: ["ready"] }, calls)));
    expect(end.state?.state).toBe("draft_pr");
    expect(calls[0].stage.id).toBe("build");
    expect(calls[0].hints).toContain("write ready");
    expect(existsSync(join(runFolder(root), "blocker.md"))).toBe(false);
  });

  test("the plan gate pauses the run until --approve plan", async () => {
    const executor = scriptedExecutor({ builds: ["ready"] });
    const paused = await runTicket(options(root, executor));
    expect(paused.line).toBe(
      "stopped at spec: waiting for plan-approval (run again with --approve plan)",
    );
    expect(stagesOf(paused)).toEqual(["triage:done", "spec:done"]);
    const again = await runTicket(options(root, executor));
    expect(again.line).toBe(paused.line);
    const approved = await runTicket(approvedPlan(executor));
    expect(approved.state?.state).toBe("draft_pr");
    expect(approved.state?.history[2].stage).toBe("build");
  });

  test("a missing piece names the stage it belongs to", async () => {
    rmSync(join(root, ".claude/agents/builder.md"));
    const end = await runTicket(options(root, scriptedExecutor({ builds: ["ready"] })));
    expect(end.line).toBe("stopped at build: no .claude/agents/builder.md");
    rmSync(join(root, ".ai-sdlc/workflows.json"));
    const blueprint = await runTicket(options(root, scriptedExecutor({ builds: ["ready"] })));
    expect(blueprint.line).toBe("stopped at blueprint: no .ai-sdlc/workflows.json");
  });

  test("a missing verify script names the verify stage", async () => {
    rmSync(join(root, "verify/feature.sh"));
    const end = await runTicket(options(root, scriptedExecutor({ builds: ["ready"] })));
    expect(end.line).toBe("stopped at verify: no verify/feature.sh");
  });

  test("two stages that share one session park the run", async () => {
    const executor = scriptedExecutor({ builds: ["ready"], reuseSession: true });
    const end = await runTicket(approvedPlan(executor));
    expect(end.state?.state).toBe("needs_human");
    expect(end.state?.reason).toBe(
      "session same-session was already used by triage: each stage must be a fresh claude -p",
    );
  });

  test("a spec with a missing test parks the run before build", async () => {
    const spec = SPEC.replace(
      "Hidden for closed issues. Test: apps/web/src/badge.test.ts",
      "Hidden for closed issues",
    );
    const calls: StageRequest[] = [];
    const executor = scriptedExecutor({ builds: ["ready"], spec }, calls);
    const end = await runTicket(approvedPlan(executor));
    expect(end.code).toBe(1);
    expect(end.state?.state).toBe("needs_human");
    expect(end.state?.stage).toBe("spec");
    expect(end.state?.reason).toBe("spec check: AC-2 names no test");
    expect(stagesOf(end)).toEqual(["triage:done", "spec:parked"]);
    expect(calls.map((call) => call.stage.id)).toEqual(["triage", "spec"]);
    expect(read("blocker.md")).toContain("spec check: AC-2 names no test");
  });

  test("a finished run is not run twice", async () => {
    await runTicket(approvedPlan(scriptedExecutor({ builds: ["ready"] })));
    const again = await runTicket(approvedPlan(scriptedExecutor({ builds: ["ready"] })));
    expect(again.line).toBe(`factory: ${TICKET} is already draft_pr`);
  });
});

describe("approveMerge", () => {
  test("a stale branch is rebased, verified again, and approved at the new head", async () => {
    await runTicket(approvedPlan(scriptedExecutor({ builds: ["ready"] })));
    const oldHead = headSha(root);
    git(root, "checkout", "-q", "main");
    commitFile(root, "docs/news.md", "A teammate merged this.\n");
    git(root, "checkout", "-q", `factory/${TICKET}`);
    const logged: string[] = [];
    const end = approveMerge({
      ...options(root, scriptedExecutor({ builds: [] })),
      log: (line) => logged.push(line),
    });
    const newHead = headSha(root);
    expect(newHead).not.toBe(oldHead);
    expect(end.line).toBe(`factory: ${TICKET} approved for merge at ${newHead.slice(0, 12)}`);
    expect(end.state?.state).toBe("approved");
    const approval = end.state?.approvals.find((given) => given.gate === "merge-approval");
    expect(approval?.head).toBe(newHead);
    expect(logged[0]).toBe("stale: the branch is behind main; rebasing and verifying again");
    expect(JSON.parse(read("evidence.json")).head).toBe(newHead);
  });

  test("a fresh branch is approved at its own head", async () => {
    await runTicket(approvedPlan(scriptedExecutor({ builds: ["ready"] })));
    const end = approveMerge(options(root, scriptedExecutor({ builds: [] })));
    expect(end.line).toBe(`factory: ${TICKET} approved for merge at ${headSha(root).slice(0, 12)}`);
  });

  test("merge approval before a draft PR is refused", () => {
    const end = approveMerge(options(root, scriptedExecutor({ builds: [] })));
    expect(end.line).toBe("stopped at pr: merge-approval needs a draft PR first");
  });
});
