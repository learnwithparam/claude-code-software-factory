// Learner pages follow teach's rules: grade 6, short sentences, a caption under every picture,
// and the five-part lesson layout. scripts/learner-clarity.mjs is teach's file, copied as is.
const run = Bun.spawnSync(["bun", "scripts/learner-clarity.mjs"], {
  stdout: "inherit",
  stderr: "inherit",
});
process.exit(run.exitCode ?? 1);

export {};
