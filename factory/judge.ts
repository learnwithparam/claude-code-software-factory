// bun factory/judge.ts <spec file> <screenshot or page text file> [--replay <saved output>]
//
// An advisory judge: a small model reads the spec and what the page shows, and gives a score from
// 0 to 10 with reasons. It is advice for the human reviewer and never gates a merge: no gate,
// check or test reads its score. --replay reads a saved `claude -p --output-format json` result.
import { readFileSync } from "node:fs";
import { z } from "zod";
import { ALIAS } from "../config/claude-code";

const reasonText = z.string().min(1);

export const Verdict = z.object({
  score: z.number().min(0).max(10),
  reasons: z.array(reasonText).min(1),
});
export type Verdict = z.infer<typeof Verdict>;

export const VERDICT_SCHEMA = {
  type: "object",
  properties: {
    score: { type: "number", minimum: 0, maximum: 10 },
    reasons: { type: "array", items: { type: "string" }, minItems: 1 },
  },
  required: ["score", "reasons"],
};

export function judgeArguments(spec: string, shown: string): string[] {
  const prompt = [
    "Score from 0 to 10 how well the page matches the spec. Give one reason per point lost.",
    "## Spec",
    spec,
    "## What the page shows",
    shown,
  ].join("\n\n");
  const schema = JSON.stringify(VERDICT_SCHEMA);
  return [
    "claude",
    "-p",
    "--model",
    ALIAS.fast,
    "--output-format",
    "json",
    "--json-schema",
    schema,
    prompt,
  ];
}

// The part of a git diff that touches the web app. The judge reads only this and the spec.
export function webDiff(diff: string): string {
  const files = diff.split(/^(?=diff --git )/m);
  return files.filter((part) => part.startsWith("diff --git a/apps/web/")).join("");
}

// The pr-body section a human reads. The score is advice: no gate, check or test reads it.
export function judgeSection(saved: string): string {
  const read = readVerdict(saved);
  const lines = ["## UI judge (advisory)", ""];
  if (!read.ok) return [...lines, `The judge gave no verdict: ${read.why}.`, ""].join("\n");
  lines.push(`Score ${read.verdict.score}/10. A small model read the spec and the apps/web diff.`);
  lines.push("No gate reads this score.", "");
  for (const reason of read.verdict.reasons) lines.push(`- ${reason}`);
  return [...lines, ""].join("\n");
}

// Reads what Claude Code prints with --output-format json.
// Its structured_output field holds the verdict.
// stdout only: Claude Code prints warnings to stderr, and one stray line there would make the
// saved result unreadable.
export function askJudge(spec: string, shown: string, cwd: string): string {
  const finished = Bun.spawnSync(judgeArguments(spec, shown), {
    cwd,
    stdout: "pipe",
    stderr: "ignore",
    stdin: "ignore",
    env: process.env,
  });
  return finished.stdout.toString();
}

export function readVerdict(
  text: string,
): { ok: true; verdict: Verdict } | { ok: false; why: string } {
  let raw: { structured_output?: unknown };
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, why: "the saved judge output is not JSON" };
  }
  const parsed = Verdict.safeParse(raw.structured_output);
  if (!parsed.success) return { ok: false, why: "the saved judge output has no score and reasons" };
  return { ok: true, verdict: parsed.data };
}

function show(text: string): number {
  const read = readVerdict(text);
  if (!read.ok) {
    console.log(`judge: ${read.why}`);
    return 1;
  }
  console.log(`judge (advice only, never a gate): ${read.verdict.score}/10`);
  for (const reason of read.verdict.reasons) console.log(`  - ${reason}`);
  return 0;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const replayIndex = args.indexOf("--replay");
  if (replayIndex !== -1) process.exit(show(readFileSync(args[replayIndex + 1] ?? "", "utf8")));
  const [specFile, shownFile] = args;
  if (!specFile || !shownFile) {
    console.error("Give a spec file and a page file, or --replay <saved output>.");
    process.exit(2);
  }
  const output = askJudge(
    readFileSync(specFile, "utf8"),
    readFileSync(shownFile, "utf8"),
    process.cwd(),
  );
  process.exit(show(output));
}
