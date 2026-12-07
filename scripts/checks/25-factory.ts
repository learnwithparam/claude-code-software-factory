// The factory at this checkpoint: a replay of ILI-107 must end the way this checkpoint expects.
// At 08 it reaches draft_pr; before 08 it stops at the stage the walk doc names. No model runs.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { currentCheckpoint } from "../checkpoint";
import { endingProblem } from "../factory-ending";
import { ROOT } from "../structure";

const replay = Bun.spawnSync(["bun", "bin/factory", "run", "ILI-107", "--replay"], {
  cwd: ROOT,
  stdout: "pipe",
  stderr: "pipe",
  env: { ...process.env, CI: "1" },
});
const output = `${replay.stdout.toString()}${replay.stderr.toString()}`.trim();
const last = output.split("\n").at(-1) ?? "";
const walkDoc = readFileSync(join(ROOT, "docs/checkpoint-walk.md"), "utf8");
const problem = endingProblem(currentCheckpoint(ROOT), last, replay.exitCode, walkDoc);
if (problem) {
  console.log(`factory replay: ${problem}`);
  console.log(output || "(no output)");
  process.exit(1);
}
console.log(`factory replay: ${last}`);
