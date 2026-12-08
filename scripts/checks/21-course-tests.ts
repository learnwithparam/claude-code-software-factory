// The course tests: they need the checkpoint tags and finished/recordings, so a factory work copy
// cannot run them. Plain bun test skips tests/course (see bunfig.toml); this step runs it.
import { join } from "node:path";
import { ROOT } from "../structure";

const run = Bun.spawnSync(["bun", "test", "--timeout", "300000", "./"], {
  cwd: join(ROOT, "tests", "course"),
  stdout: "pipe",
  stderr: "pipe",
  env: { ...process.env, CI: "1" },
});
const output = `${run.stdout.toString()}${run.stderr.toString()}`;
const lines = output.trim().split("\n");
// Name every failing test, not only the totals, so a red step says what to open.
for (const line of lines.filter((line) => line.startsWith("(fail)"))) console.log(line);
console.log(lines.slice(-4).join("\n"));
if (!/ [1-9]\d* pass/.test(output)) {
  console.log("course tests: no test ran in tests/course");
  process.exit(1);
}
process.exit(run.exitCode ?? 1);
