// bun run verify <NN> [--root <dir>]   or   bun run verify <ticket id> [--root <dir>]
// Checks one checkpoint: runs every rule in checks/NN-*.ts against a tree (this repo by default).
// Prints PASS or FAIL per rule, with what to try next. Exit 0 when every rule holds.
// Given a ticket id like ILI-125, it grades that ticket instead: its hidden tests, offline.
// scripts/test-checkpoints.ts runs these same rules against every tag.
import { readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Rule } from "../checks/lib/rule";
import { ROOT } from "./structure";

export function checkFileFor(number: string): string | null {
  const name = readdirSync(join(ROOT, "checks")).find((file) => file.startsWith(`${number}-`));
  return name ? join(ROOT, "checks", name) : null;
}

export function checkNumbers(): string[] {
  return readdirSync(join(ROOT, "checks"))
    .filter((file) => /^\d\d-.+\.ts$/.test(file))
    .map((file) => file.slice(0, 2))
    .sort();
}

export type Outcome = {
  says: string;
  kind: Rule["kind"];
  result: "pass" | "fail" | "error";
  error?: string;
};

// A rule that crashes is an ERROR, kept apart from a FAIL. Verify prints both as FAIL lines,
// so the learner has one line to act on; the walk tells them apart.
async function outcomeOf(rule: Rule, dir: string): Promise<Outcome> {
  const base = { says: rule.says, kind: rule.kind };
  try {
    return { ...base, result: (await rule.test(dir)) ? "pass" : "fail" };
  } catch (error) {
    return {
      ...base,
      result: "error",
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

// A rule for a planted defect stops counting once the tree is at the lesson that fixes it.
const retired = (rule: Rule, checkpoint?: string) =>
  Boolean(checkpoint && rule.holdsUntil && checkpoint >= rule.holdsUntil);

function report(rule: Rule, ok: boolean) {
  if (ok) console.log(`  PASS  ${rule.says}`);
  else console.log(`  FAIL  ${rule.says}\n        Try next: ${rule.tryNext}`);
}

// checkpoint: the one the tree is at. Without it, every rule counts.
export async function verify(number: string, dir: string, print = true, checkpoint?: string) {
  const file = checkFileFor(number);
  if (!file) throw new Error(`no check file checks/${number}-*.ts`);
  const all: Rule[] = (await import(file)).default;
  const rules = all.filter((rule) => !retired(rule, checkpoint));
  const outcomes: Outcome[] = [];
  for (const rule of rules) {
    const outcome = await outcomeOf(rule, dir);
    outcomes.push(outcome);
    if (print) report(rule, outcome.result === "pass");
  }
  const failed = outcomes
    .filter((outcome) => outcome.result !== "pass")
    .map((outcome) => outcome.says);
  return { pass: failed.length === 0, failed, total: rules.length, outcomes };
}

if (import.meta.main) {
  const number = process.argv[2];
  const rootFlag = process.argv.indexOf("--root");
  const dir = resolve(rootFlag > 0 ? (process.argv[rootFlag + 1] ?? ROOT) : ROOT);
  if (!number) {
    console.error(`Name a checkpoint, one of: ${checkNumbers().join(", ")}`);
    process.exit(2);
  }
  if (/^ILI-\d+[a-z]?$/.test(number)) {
    // Loaded here, so the checkpoint path works where verify.ts is copied without holdout.ts.
    const { runHoldout } = await import("./holdout");
    const ticket = runHoldout(number, dir);
    if (!ticket.pass) console.log(ticket.output.trim());
    console.log(`HOLDOUT ${number} status=${ticket.pass ? "PASS" : "FAIL"}`);
    process.exit(ticket.pass ? 0 : 1);
  }
  const result = await verify(number, dir);
  const passed = result.total - result.failed.length;
  console.log(`verify ${number}: ${passed} of ${result.total} rules hold.`);
  process.exit(result.pass ? 0 : 1);
}
