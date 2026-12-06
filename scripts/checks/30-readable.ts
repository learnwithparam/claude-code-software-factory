// Code a beginner can read: whole-word names, short lines.
const run = Bun.spawnSync(["bun", "scripts/readable.ts"], {
  stdout: "inherit",
  stderr: "inherit",
  env: { ...process.env, CI: "1" },
});
process.exit(run.exitCode ?? 1);

export {};
