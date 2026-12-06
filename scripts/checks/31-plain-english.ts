// Pages a beginner can read: grade 6, short sentences.
const run = Bun.spawnSync(["bun", "scripts/plain-english.ts"], {
  stdout: "inherit",
  stderr: "inherit",
  env: { ...process.env, CI: "1" },
});
process.exit(run.exitCode ?? 1);

export {};
