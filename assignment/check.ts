// bun assignment/check.ts <repo-dir> [--run <ID>]
//
// Checks a learner's factory repo: the blueprint files, one finished run folder, and that the
// run's evidence points at real commits in that repo's git history.
// Prints the first missing item and exits 1, or prints one pass line.
//
// Honest limit: this is checked against git, not tamper-proof. Someone who rewrites both the
// commits and evidence.json by hand can fool it. It catches a missing step or a made-up commit,
// which is what it is for.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { checkRunFolder } from "../factory/check-pr-body";
import { GOVERNANCE, loadGovernance, loadWorkflow, RUNS, WORKFLOWS } from "../factory/config";
import { changedFiles, git, isGitRepo } from "../factory/git";
import type { Evidence } from "../factory/verify";

const RUN_FILES = [
  "triage.json",
  "spec.md",
  "evidence.json",
  "change.diff",
  "audit.jsonl",
  "pr-body.md",
];

export type Verdict = { ok: true; line: string } | { ok: false; line: string };
const fail = (line: string): Verdict => ({ ok: false, line: `FAIL ${line}` });

function pickRun(dir: string, asked?: string): string | null {
  const runs = join(dir, RUNS);
  if (asked) return existsSync(join(runs, asked)) ? asked : null;
  if (!existsSync(runs)) return null;
  const folders = readdirSync(runs, { withFileTypes: true }).filter((entry) => entry.isDirectory());
  return folders.map((entry) => entry.name).sort()[0] ?? null;
}

function blueprintProblem(dir: string): string | null {
  const workflow = loadWorkflow(dir);
  if (!workflow.ok) return `${workflow.why} (copy factory/templates/workflows.json to start)`;
  const governance = loadGovernance(dir);
  if (!governance.ok) return `${governance.why} (copy factory/templates/governance.json to start)`;
  return null;
}

function readEvidence(runDir: string): Evidence | string {
  try {
    return JSON.parse(readFileSync(join(runDir, "evidence.json"), "utf8")) as Evidence;
  } catch {
    return "evidence.json is not valid JSON";
  }
}

function sameList(first: string[], second: string[]): boolean {
  const left = [...first].sort();
  const right = [...second].sort();
  return left.length === right.length && left.every((path, index) => path === right[index]);
}

// git patch-id gives the same id to two diffs that change the same lines, whatever their order.
function patchId(dir: string, diff: string): string {
  const result = Bun.spawnSync(["git", "patch-id", "--stable"], {
    cwd: dir,
    stdin: new TextEncoder().encode(diff),
  });
  return result.stdout.toString().split(" ")[0] ?? "";
}

function diffProblem(dir: string, runDir: string, evidence: Evidence): string | null {
  const saved = readFileSync(join(runDir, "change.diff"), "utf8");
  const real = git(dir, "diff", evidence.base, evidence.head).output;
  if (patchId(dir, saved) === patchId(dir, real)) return null;
  return `change.diff does not match git diff ${evidence.base}..${evidence.head}`;
}

function evidenceProblem(dir: string, runDir: string, id: string): string | null {
  const evidence = readEvidence(runDir);
  if (typeof evidence === "string") return evidence;
  if (evidence.status !== "GREEN") {
    return `evidence.json for ${id} is ${evidence.status}, not GREEN (gate ${evidence.failed})`;
  }
  if (!isGitRepo(dir)) return `${dir} is not a git repo, so the evidence cannot be checked`;
  for (const sha of [evidence.base, evidence.head]) {
    if (git(dir, "cat-file", "-e", `${sha}^{commit}`).code !== 0) {
      return `evidence.json names commit ${sha}, which is not in this repo's git history`;
    }
  }
  const actual = changedFiles(dir, evidence.base, evidence.head);
  if (!sameList(actual, evidence.files)) {
    const listed = evidence.files.join(", ");
    return `evidence.json lists files ${listed}, but git shows ${actual.join(", ")}`;
  }
  return diffProblem(dir, runDir, evidence);
}

// The parts of a hand-in that need no git: every run file, GREEN evidence, a PR body that passes.
export function runFolderProblem(runDir: string, repoDir: string): string | null {
  const missing = RUN_FILES.find((file) => !existsSync(join(runDir, file)));
  if (missing) return `no ${missing} in ${runDir}`;
  const evidence = readEvidence(runDir);
  if (typeof evidence === "string") return evidence;
  if (evidence.status !== "GREEN") return `evidence.json is ${evidence.status}, not GREEN`;
  const body = checkRunFolder(runDir, repoDir);
  return body.length > 0 ? `pr-body.md: ${body[0]}` : null;
}

export function checkAssignment(repoDir: string, asked?: string): Verdict {
  const dir = resolve(repoDir);
  const blueprint = blueprintProblem(dir);
  if (blueprint) return fail(blueprint);
  const id = pickRun(dir, asked);
  if (!id) return fail(`no run folder in ${RUNS}/ (run bun run factory <ID> and commit it)`);
  const runDir = join(dir, RUNS, id);
  const missing = RUN_FILES.find((file) => !existsSync(join(runDir, file)));
  if (missing) return fail(`no ${RUNS}/${id}/${missing}`);
  const evidence = evidenceProblem(dir, runDir, id);
  if (evidence) return fail(evidence);
  const body = checkRunFolder(runDir, dir);
  if (body.length > 0) return fail(`pr-body.md: ${body[0]}`);
  const files = `${WORKFLOWS}, ${GOVERNANCE}`;
  return { ok: true, line: `PASS ${id}: ${files} and a GREEN run whose commits are real` };
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const runIndex = args.indexOf("--run");
  const asked = runIndex === -1 ? undefined : args[runIndex + 1];
  const isValue = (index: number) => runIndex !== -1 && index === runIndex + 1;
  const repoDir = args.find((argument, index) => !argument.startsWith("--") && !isValue(index));
  if (!repoDir) {
    console.error("Give your repo folder, for example: bun assignment/check.ts ../my-factory");
    process.exit(2);
  }
  const verdict = checkAssignment(repoDir, asked);
  console.log(verdict.line);
  process.exit(verdict.ok ? 0 : 1);
}
