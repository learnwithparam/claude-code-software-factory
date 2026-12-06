// syllabus.json is generated from docs/learner and backlog, never edited by hand.
const run = Bun.spawnSync(["bun", "scripts/syllabus.ts", "--check"], {
  stdout: "inherit",
  stderr: "inherit",
  env: { ...process.env, CI: "1" },
});
process.exit(run.exitCode ?? 1);

export {};
