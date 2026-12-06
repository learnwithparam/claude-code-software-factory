// The factory at this checkpoint: a replay of ILI-107 must stop at a named stage or reach
// draft_pr. A crash, or any other ending, fails the check. A replay never calls a model.
const replay = Bun.spawnSync(["bun", "bin/factory", "run", "ILI-107", "--replay"], {
  stdout: "pipe",
  stderr: "pipe",
  env: { ...process.env, CI: "1" },
});
const output = `${replay.stdout.toString()}${replay.stderr.toString()}`.trim();
const last = output.split("\n").at(-1) ?? "";
const named = /^stopped at [a-z][a-z0-9-]*: \S/.test(last);
const finished = /^factory: ILI-107 reached draft_pr/.test(last);
const expectedCode = finished ? 0 : 1;
if ((named || finished) && replay.exitCode === expectedCode) {
  console.log(`factory replay: ${last}`);
  process.exit(0);
}
console.log("factory replay ended without naming a stage:");
console.log(output || "(no output)");
process.exit(1);

export {};
