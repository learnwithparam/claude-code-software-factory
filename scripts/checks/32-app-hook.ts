// The first lesson page names the app before the problem.
// scripts/app-hook.mjs is teach's file, copied as is.
const run = Bun.spawnSync(["node", "scripts/app-hook.mjs", "docs/learner/00-setup.md"], {
  stdout: "inherit",
  stderr: "inherit",
});
process.exit(run.exitCode ?? 1);

export {};
