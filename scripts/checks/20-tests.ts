// The visible tests. Holdouts and finished/ are skipped here (see bunfig.toml).
const run = Bun.spawnSync(["bun", "test"], {
  stdout: "inherit",
  stderr: "inherit",
  env: { ...process.env, CI: "1" },
});
process.exit(run.exitCode ?? 1);

export {};
