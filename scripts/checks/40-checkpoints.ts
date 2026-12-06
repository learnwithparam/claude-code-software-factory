// Every checkpoint tag: its check fails on the tag before and passes on its own.
const run = Bun.spawnSync(["bun", "scripts/test-checkpoints.ts"], {
  stdout: "inherit",
  stderr: "inherit",
});
process.exit(run.exitCode ?? 1);

export {};
