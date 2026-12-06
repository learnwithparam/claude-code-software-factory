// Learner pages ask Claude to write code; they never tell the learner to write it.
const run = Bun.spawnSync(["bun", "scripts/text-audit.ts"], {
  stdout: "inherit",
  stderr: "inherit",
  env: { ...process.env, CI: "1" },
});
process.exit(run.exitCode ?? 1);

export {};
