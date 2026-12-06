// bun run nightly: the slow checks, one line per step and a summary at the end.
// Run it by hand or from your own scheduler. It never calls a model.
// A step whose script or folder is missing is reported as missing, never as a pass.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
type Step = { name: string; command: string[]; needs: string };
type Result = "pass" | "fail" | "missing";

const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
  scripts?: Record<string, string>;
};
const scripts = pkg.scripts ?? {};
const TRUTH = "scripts/parity/truth.ts";

// The engine commands come from the parity harness itself, so this list never drifts.
async function engineCommands(): Promise<string[]> {
  if (!existsSync(join(root, TRUTH))) return [];
  const truth = (await import(join(root, TRUTH))) as { COMMANDS?: readonly string[] };
  return [...(truth.COMMANDS ?? [])];
}

async function engineSteps(): Promise<Step[]> {
  const commands = await engineCommands();
  if (commands.length === 0) return [{ name: "parity", command: [], needs: TRUTH }];
  return commands.map((command) => ({
    name: `parity ${command}`,
    command: ["bun", "scripts/parity.ts", command, "--count", "1000"],
    needs: "scripts/parity.ts",
  }));
}

const steps: Step[] = [
  { name: "e2e", command: ["bun", "run", "e2e"], needs: "script:e2e" },
  ...(await engineSteps()),
  {
    name: "engine tests",
    command: ["cargo", "test", "--manifest-path", "crates/ilinear-engine/Cargo.toml"],
    needs: "crates/ilinear-engine/Cargo.toml",
  },
  { name: "walk", command: ["bun", "run", "walk"], needs: "script:walk" },
];

function present(needs: string): boolean {
  if (needs.startsWith("script:")) return Boolean(scripts[needs.slice("script:".length)]);
  return existsSync(join(root, needs));
}

function describeNeed(needs: string): string {
  if (needs.startsWith("script:")) return `no "${needs.slice("script:".length)}" script`;
  return `no ${needs}`;
}

function printTail(output: string): void {
  const lines = output.trim().split("\n");
  for (const line of lines.slice(-5)) console.log(`         ${line}`);
}

function run(step: Step): Result {
  if (!present(step.needs) || step.command.length === 0) {
    console.log(`missing  ${step.name}: ${describeNeed(step.needs)}`);
    return "missing";
  }
  const started = Date.now();
  const finished = Bun.spawnSync(step.command, { cwd: root, stdout: "pipe", stderr: "pipe" });
  const took = Math.round((Date.now() - started) / 1000);
  const result: Result = finished.exitCode === 0 ? "pass" : "fail";
  console.log(`${result.padEnd(8)} ${step.name} (${took} seconds)`);
  if (result === "fail") printTail(`${finished.stdout.toString()}${finished.stderr.toString()}`);
  return result;
}

const results = steps.map(run);
const count = (wanted: Result) => results.filter((result) => result === wanted).length;
const failed = count("fail");
const missing = count("missing");
console.log(`nightly: ${count("pass")} passed, ${failed} failed, ${missing} missing`);
process.exit(failed > 0 || missing > 0 ? 1 : 0);
