// bun run holdout <ILI-id> [--root <dir>]
// Runs the hidden tests for one ticket, outside the agent. The agent never reads holdout/:
// the hooks block it, and this script is the only way they run.
// Prints one line: HOLDOUT <id> status=PASS|FAIL, and exits 0 on PASS.
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { ROOT } from "./structure";

// A hidden test counts as failing only for the reason it names: an acceptance test (AC-) that
// ran and failed. A crash between tests, a timeout or a package that will not load is the wrong
// reason. Returns null for a fair failure, else why it is not one.
export function unfairFailure(output: string): string | null {
  if (/Cannot find (module|package) ['"](?![./])/.test(output)) return "a package did not load";
  if (/Unhandled error (between|in) tests?/i.test(output)) return "an error outside any test";
  if (/timed out after \d+ ?ms/i.test(output)) return "a test timed out";
  if (!/^\(fail\) AC-/m.test(output)) return "no acceptance test (AC-) failed";
  return null;
}

// The commit a change started from, for tests that compare against it (ILI-113 AC-1).
// VERIFY_BASE wins; else checkpoint/00-start, the tree every ticket is written against.
export function baseCommit(): string {
  const named = process.env.ILINEAR_BASE ?? process.env.VERIFY_BASE;
  if (named) return named;
  const tag = Bun.spawnSync(
    ["git", "rev-parse", "--verify", "--quiet", "checkpoint/00-start^{commit}"],
    {
      cwd: ROOT,
    },
  );
  return tag.exitCode === 0 ? tag.stdout.toString().trim() : "";
}

export function runHoldout(id: string, root = ROOT): { pass: boolean; output: string } {
  const folder = join(ROOT, "holdout", id);
  if (!existsSync(folder)) return { pass: false, output: `no holdout folder holdout/${id}` };
  const run = Bun.spawnSync(["bun", "test", `./${id}/`], {
    cwd: join(ROOT, "holdout"),
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, ILINEAR_ROOT: resolve(root), ILINEAR_BASE: baseCommit(), CI: "1" },
  });
  const output = `${run.stdout.toString()}${run.stderr.toString()}`;
  return { pass: run.exitCode === 0, output };
}

if (import.meta.main) {
  const id = process.argv[2];
  const rootFlag = process.argv.indexOf("--root");
  const root = rootFlag > 0 ? process.argv[rootFlag + 1] : ROOT;
  if (!id) {
    console.error("Name a ticket, for example: bun run holdout ILI-102");
    process.exit(2);
  }
  const result = runHoldout(id, root);
  if (!result.pass || process.argv.includes("--verbose")) console.log(result.output.trim());
  console.log(`HOLDOUT ${id} status=${result.pass ? "PASS" : "FAIL"}`);
  process.exit(result.pass ? 0 : 1);
}
