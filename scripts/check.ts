// bun run check: the one gate. Runs every file in scripts/checks/ in name order,
// each as its own process, and fails if any of them fails.
// A new check is a new file in scripts/checks/, so nobody edits a shared list.
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./structure";

const folder = join(ROOT, "scripts", "checks");
const only = process.argv[2];
const steps = readdirSync(folder)
  .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
  .filter((name) => !only || name.includes(only))
  .sort();

if (steps.length === 0) {
  console.log(`check: no step in scripts/checks has "${only}" in its name`);
  process.exit(1);
}

function runStep(step: string): boolean {
  const started = Date.now();
  const run = Bun.spawnSync(["bun", join(folder, step)], {
    cwd: ROOT,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, FORCE_COLOR: "0" },
  });
  const took = ((Date.now() - started) / 1000).toFixed(1);
  const ok = run.exitCode === 0;
  console.log(`${ok ? "ok  " : "FAIL"}  ${step.replace(/\.ts$/, "")}  (${took} s)`);
  if (!ok) {
    const output = `${run.stdout.toString()}${run.stderr.toString()}`.trim();
    const tail = output.split("\n").slice(-40);
    console.log(tail.map((line) => `      ${line}`).join("\n"));
  }
  return ok;
}

const failed = steps.filter((step) => !runStep(step));
if (failed.length > 0) {
  console.log(`check: ${failed.length} of ${steps.length} failed: ${failed.join(", ")}`);
  process.exit(1);
}
console.log(`check: all ${steps.length} passed.`);
