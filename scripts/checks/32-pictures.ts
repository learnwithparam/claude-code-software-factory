// The README and each lesson page show real pictures, and no image link is broken or unused.
// It reads committed files only: no browser, no display, so it runs on any machine.
const run = Bun.spawnSync(["bun", "scripts/pictures.ts"], {
  stdout: "inherit",
  stderr: "inherit",
  env: { ...process.env, CI: "1" },
});
process.exit(run.exitCode ?? 1);

export {};
