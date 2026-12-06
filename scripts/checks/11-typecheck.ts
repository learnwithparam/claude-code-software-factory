// TypeScript across every workspace.
const run = Bun.spawnSync(["bunx", "tsc", "--noEmit", "-p", "tsconfig.json"], {
  stdout: "inherit",
  stderr: "inherit",
  env: { ...process.env, CI: "1" },
});
process.exit(run.exitCode ?? 1);

export {};
