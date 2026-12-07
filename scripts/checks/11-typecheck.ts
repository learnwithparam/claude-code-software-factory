// TypeScript across every workspace. -b follows the project references, so web cannot reach
// a file outside the projects it names.
const run = Bun.spawnSync(["bunx", "tsc", "-b"], {
  stdout: "inherit",
  stderr: "inherit",
  env: { ...process.env, CI: "1" },
});
process.exit(run.exitCode ?? 1);

export {};
