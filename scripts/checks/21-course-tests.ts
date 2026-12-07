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
const lastLines = output.trim().split("\n").slice(-4);
console.log(lastLines.join("\n"));
if (!/ [1-9]\d* pass/.test(output)) {
  console.log("course tests: no test ran in tests/course");
  process.exit(1);
}
process.exit(run.exitCode ?? 1);
