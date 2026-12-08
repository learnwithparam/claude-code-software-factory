// Parity between the TypeScript source of truth and each command the Rust engine has:
// 1,000 seeded queries per command. The engine may list only commands truth knows, and from
// the checkpoint where a command is ported live it must list that command.
import { currentCheckpoint } from "../checkpoint";
import { buildEngine, supportedCommands } from "../parity/engine";
import { listedProblem } from "../parity/listed";
import { ROOT } from "../structure";

const listed = supportedCommands(buildEngine(ROOT));
const problem = listedProblem(listed, currentCheckpoint(ROOT));
if (problem) {
  console.log(`parity: ${problem}`);
  process.exit(1);
}
const run = Bun.spawnSync(
  ["bun", "scripts/parity.ts", "all", "--count", "1000", "--seed", "20261212"],
  { cwd: ROOT, stdout: "inherit", stderr: "inherit" },
);
process.exit(run.exitCode ?? 1);
