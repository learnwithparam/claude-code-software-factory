// No skipped tests, no mocked network, no fixed sleeps.
const run = Bun.spawnSync(["bun", "scripts/no-fakes.ts"], {
  stdout: "inherit",
  stderr: "inherit",
  env: { ...process.env, CI: "1" },
});
process.exit(run.exitCode ?? 1);

export {};
