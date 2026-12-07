// Two real tickets, ILI-115 and ILI-116, both add a route to services/api/src/app.ts. ILI-115
// merges first, so ILI-116's approval must go stale, and a merge at its old head is refused.
// The stages are a plain function that commits each ticket's reference patch. No model runs.
import { beforeAll, expect, setDefaultTimeout, test } from "bun:test";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "../../scripts/structure";
import { exportTree } from "../../scripts/tree-copy";
import type { StageExecutor } from "../executors";
import { git, headSha } from "../git";
import { approveMerge, checkMerge, type RunOptions, runTicket } from "../run";

let repo = "";
// Each stage call is a fresh session, as the factory requires.
let sessions = 0;

function must(...args: string[]): string {
  const ran = git(repo, ...args);
  if (ran.code !== 0) throw new Error(`git ${args.join(" ")}: ${ran.output}`);
  return ran.output.trim();
}

// A spec that passes the spec check: each AC names a test file.
function specFor(id: string): string {
  const ticket = readFileSync(join(ROOT, "backlog", `${id}.md`), "utf8");
  const criteria = ticket.split("\n").filter((line) => line.startsWith("- AC-"));
  const named = criteria.map((line) => `${line}. Test: services/api/tests/${id}.test.ts`);
  const sections = ["## Non-goals", "", "- None", "", "## Assumptions", "", "- None", ""];
  return ["# Spec", "", "## Acceptance", "", ...named, "", ...sections].join("\n");
}

// Each stage writes what the real one would. Build commits the ticket's reference patch.
function patchExecutor(id: string): StageExecutor {
  return async (request) => {
    const stage = request.stage.id;
    if (stage === "triage") writeFileSync(request.outputFile, '{"type":"feature"}\n');
    if (stage === "spec") writeFileSync(request.outputFile, specFor(id));
    if (stage === "review") writeFileSync(request.outputFile, "No problems.\n\nVERDICT: clean\n");
    if (stage === "build") {
      must("apply", join(ROOT, "finished/reference", `${id}.patch`));
      must("add", "-A");
      must("commit", "-qm", `${id}: reference patch`);
      writeFileSync(request.outputFile, "built\n");
    }
    sessions += 1;
    return { sessionId: `${stage}-${id}-${sessions}` };
  };
}

function optionsFor(id: string): RunOptions {
  return {
    id,
    configRoot: ROOT,
    runsRoot: repo,
    workDir: repo,
    base: "main",
    mode: "live",
    executor: patchExecutor(id),
    approve: ["plan-approval"],
    log: () => {},
  };
}

// Keep both sides of each conflict: both tickets add one import and one route.
function keepBothSides(path: string): void {
  const file = join(repo, path);
  const lines = readFileSync(file, "utf8").split("\n");
  const marker = /^(<<<<<<<|=======|>>>>>>>)/;
  writeFileSync(file, lines.filter((line) => !marker.test(line)).join("\n"));
}

// An install, three gate runs and two rebases take well over the default five seconds.
setDefaultTimeout(600_000);

beforeAll(async () => {
  repo = mkdtempSync(join(tmpdir(), "stale-"));
  exportTree("checkpoint/00-start", repo);
  cpSync(join(ROOT, "verify"), join(repo, "verify"), { recursive: true });
  for (const file of ["gates.json", "governance.json"]) {
    cpSync(join(ROOT, ".ai-sdlc", file), join(repo, ".ai-sdlc", file));
  }
  // The 00 tree does not ignore run folders or what tsc -b writes yet.
  const ignore = readFileSync(join(repo, ".gitignore"), "utf8");
  writeFileSync(join(repo, ".gitignore"), `${ignore}.ai-sdlc/runs/\n*.tsbuildinfo\n.tsbuild/\n`);
  must("init", "-q", "-b", "main");
  must("config", "user.email", "factory@example.com");
  must("config", "user.name", "factory");
  must("add", "-A");
  must("commit", "-qm", "start");
  Bun.spawnSync(["bun", "install", "--frozen-lockfile"], { cwd: repo });
  for (const id of ["ILI-115", "ILI-116"]) {
    must("checkout", "-q", "-b", `factory/${id}`, "main");
    const end = await runTicket(optionsFor(id));
    if (end.state?.state !== "draft_pr") throw new Error(`${id}: ${end.line}`);
  }
  must("checkout", "-q", "factory/ILI-115");
  expect(approveMerge(optionsFor("ILI-115")).code).toBe(0);
  expect(checkMerge(optionsFor("ILI-115")).code).toBe(0);
  must("checkout", "-q", "main");
  must("merge", "-q", "--no-ff", "-m", "merge ILI-115", "factory/ILI-115");
  must("checkout", "-q", "factory/ILI-116");
});

test("ILI-116 goes stale when ILI-115 merges, and its conflict parks for a human", () => {
  const before = headSha(repo);
  const end = approveMerge(optionsFor("ILI-116"));
  expect(end.code).toBe(1);
  expect(end.state?.state).toBe("needs_human");
  expect(end.state?.reason).toContain("rebase onto main failed");
  expect(headSha(repo)).toBe(before);
  expect(checkMerge(optionsFor("ILI-116")).line).toBe("refused: ILI-116 has no merge approval");
});

// Keeping both sides leaves the two imports out of order. The pr stage alone would not see it,
// because a resumed run skips verify. The approval runs the gates on the new head and does.
test("a hand rebase is verified again before approval, and its lint slip is caught", async () => {
  const conflicted = git(repo, "rebase", "main");
  expect(conflicted.code).not.toBe(0);
  keepBothSides("services/api/src/app.ts");
  must("add", "services/api/src/app.ts");
  must("-c", "core.editor=true", "rebase", "--continue");
  expect((await runTicket(optionsFor("ILI-116"))).state?.state).toBe("draft_pr");
  const end = approveMerge(optionsFor("ILI-116"));
  expect(end.code).toBe(1);
  expect(end.state?.reason).toBe("verify RED on the new head: gate pr-gate failed");
  expect(checkMerge(optionsFor("ILI-116")).line).toBe("refused: ILI-116 has no merge approval");
});

test("once the slip is fixed, ILI-116 is approved at the head the gates saw", async () => {
  Bun.spawnSync(["bunx", "biome", "check", "--write", "services/api/src/app.ts"], { cwd: repo });
  must("commit", "-qam", "ILI-116: sort the imports after the rebase");
  const newHead = headSha(repo);
  expect((await runTicket(optionsFor("ILI-116"))).state?.state).toBe("draft_pr");
  const end = approveMerge(optionsFor("ILI-116"));
  expect(end.line).toBe(`factory: ILI-116 approved for merge at ${newHead.slice(0, 12)}`);
  const approval = end.state?.approvals.find((given) => given.gate === "merge-approval");
  expect(approval?.head).toBe(newHead);
  const evidence = readFileSync(join(repo, ".ai-sdlc/runs/ILI-116/evidence.json"), "utf8");
  expect(JSON.parse(evidence)).toMatchObject({ head: newHead, status: "GREEN" });
  expect(checkMerge(optionsFor("ILI-116")).code).toBe(0);
});

test("a commit after the merge approval makes it stale: rebase and re-verify", () => {
  const approved = headSha(repo);
  writeFileSync(join(repo, "NOTES.md"), "one more change\n");
  must("add", "NOTES.md");
  must("commit", "-qm", "late change");
  const end = checkMerge(optionsFor("ILI-116"));
  expect(end.code).toBe(1);
  const now = headSha(repo).slice(0, 12);
  const was = approved.slice(0, 12);
  expect(end.line).toBe(`stale: rebase and re-verify (approved at ${was}, branch is at ${now})`);
});
