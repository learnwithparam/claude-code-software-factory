// Every lesson page has the five parts, a prompt, a diagram, and numbers from runs.
const run = Bun.spawnSync(["bun", "scripts/lessons.ts"], {
  stdout: "inherit",
  stderr: "inherit",
  env: { ...process.env, CI: "1" },
});
process.exit(run.exitCode ?? 1);

export {};
