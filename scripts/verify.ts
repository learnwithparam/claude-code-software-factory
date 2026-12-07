// bun run verify <NN> [--root <dir>]
// Checks one checkpoint: runs every rule in checks/NN-*.ts against a tree (this repo by default).
// Prints PASS or FAIL per rule, with what to try next. Exit 0 when every rule holds.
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

async function holds(rule: Rule, dir: string): Promise<boolean> {
  try {
    return await rule.test(dir);
  } catch {
    // A rule that crashes counts as not met, so the learner sees a FAIL line to act on.
    return false;
  }
}

// A rule for a planted defect stops counting once the tree is at the lesson that fixes it.
const retired = (rule: Rule, at?: string) =>
  Boolean(at && rule.holdsUntil && at >= rule.holdsUntil);

function report(rule: Rule, ok: boolean) {
  if (ok) console.log(`  PASS  ${rule.says}`);
  else console.log(`  FAIL  ${rule.says}\n        Try next: ${rule.tryNext}`);
}

// at: the checkpoint the tree is at. Without it, every rule counts.
export async function verify(number: string, dir: string, print = true, at?: string) {
  const file = checkFileFor(number);
  if (!file) throw new Error(`no check file checks/${number}-*.ts`);
  const all: Rule[] = (await import(file)).default;
  const rules = all.filter((rule) => !retired(rule, at));
  const failed: string[] = [];
  for (const rule of rules) {
    const ok = await holds(rule, dir);
    if (!ok) failed.push(rule.says);
    if (print) report(rule, ok);
  }
  return { pass: failed.length === 0, failed, total: rules.length };
}

if (import.meta.main) {
  const number = process.argv[2];
  const rootFlag = process.argv.indexOf("--root");
  const dir = resolve(rootFlag > 0 ? (process.argv[rootFlag + 1] ?? ROOT) : ROOT);
  if (!number) {
    console.error(`Name a checkpoint, one of: ${checkNumbers().join(", ")}`);
    process.exit(2);
  }
  const result = await verify(number, dir);
  const passed = result.total - result.failed.length;
  console.log(`verify ${number}: ${passed} of ${result.total} rules hold.`);
  process.exit(result.pass ? 0 : 1);
}
