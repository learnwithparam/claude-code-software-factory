// Parity between the TypeScript source of truth and each command the Rust engine has.
// A quick 200 queries here; bun run nightly runs the full 1,000.
const run = Bun.spawnSync(["bun", "scripts/parity.ts", "all", "--count", "200"], {
  stdout: "inherit",
  stderr: "inherit",
});
process.exit(run.exitCode ?? 1);

export {};
