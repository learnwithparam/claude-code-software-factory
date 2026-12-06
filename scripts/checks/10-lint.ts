// Biome lint and format on the whole repo.
const run = Bun.spawnSync(["bunx", "biome", "check", "."], {
  stdout: "inherit",
  stderr: "inherit",
  env: { ...process.env, CI: "1" },
});
process.exit(run.exitCode ?? 1);

export {};
