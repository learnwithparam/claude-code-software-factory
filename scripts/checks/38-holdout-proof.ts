// Every hidden test fails on the start tree and passes with its reference fix.
// It skips, and says why, while finished/reference/ holds no patch yet.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { scenarioProblems } from "../scenarios";
import { ROOT } from "../structure";

const gaps = scenarioProblems(ROOT);
for (const gap of gaps) console.error(gap);
if (gaps.length > 0) process.exit(1);

const folder = join(ROOT, "finished", "reference");
const patches = existsSync(folder)
  ? readdirSync(folder).filter((name) => name.endsWith(".patch"))
  : [];
if (patches.length === 0) {
  console.log("holdout-proof skipped: finished/reference/ has no .patch file yet.");
  process.exit(0);
}
// The proof needs the start tree. Without the tag, HEAD holds your own work and the
// reference fixes no longer apply, so a fork or a copy with no tags skips. CI must have it.
const tag = Bun.spawnSync([
  "git",
  "rev-parse",
  "--verify",
  "--quiet",
  "refs/tags/checkpoint/00-start",
]);
if (tag.exitCode !== 0) {
  if (process.env.GITHUB_ACTIONS) {
    console.error("holdout-proof: CI has no checkpoint/00-start tag. Fetch tags in check.yml.");
    process.exit(1);
  }
  console.log("holdout-proof skipped: no checkpoint/00-start tag here. Run git fetch --tags.");
  process.exit(0);
}
const run = Bun.spawnSync(["bun", "scripts/holdout-proof.ts"], {
  stdout: "inherit",
  stderr: "inherit",
  env: { ...process.env, CI: "1" },
});
process.exit(run.exitCode ?? 1);
