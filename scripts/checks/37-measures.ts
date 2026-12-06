// Every number in docs/measures.md matches its run file, or says pending.
const run = Bun.spawnSync(["bun", "scripts/measures.ts"], {
  stdout: "inherit",
  stderr: "inherit",
  env: { ...process.env, CI: "1" },
});
process.exit(run.exitCode ?? 1);

export {};
