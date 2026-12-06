// bun scripts/text-audit.ts [files...]: the learner never writes code, Claude does.
// Every page in docs/learner/ is read outside its ```prompt fences. There, a line that tells
// the learner to write code fails: "write the", "implement", "edit the file", "type this code",
// "open the file and add". Inside a prompt fence the same words are fine:
// they are words for Claude.
// A sentence where Claude is the one doing it ("Ask Claude to write the spec") is fine too.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { linesOf } from "./lessons";
import { ROOT } from "./structure";

const CODING_ORDERS = [
  /\bwrite the\b/i,
  /\bimplement\b/i,
  /\bedit the file\b/i,
  /\btype this code\b/i,
  /\bopen the file and add\b/i,
];

export type Problem = { file: string; line: number; message: string };

// "Ask Claude to write the test": Claude is named before the words, in the same sentence.
function claudeDoesIt(text: string, position: number): boolean {
  const before = text.slice(0, position);
  const sentence = before.split(/[.!?]\s/).pop() ?? "";
  return /\bClaude\b/.test(sentence);
}

export function auditProblems(file: string, markdown: string): Problem[] {
  const problems: Problem[] = [];
  for (const [index, line] of linesOf(markdown).entries()) {
    if (line.fence === "prompt" && !line.isFence) continue;
    for (const pattern of CODING_ORDERS) {
      const found = pattern.exec(line.text);
      if (!found || claudeDoesIt(line.text, found.index)) continue;
      const words = `"${found[0]}" tells the learner to write code`;
      const message = `${words}: put it in a prompt fence, or say "Ask Claude to"`;
      problems.push({ file, line: index + 1, message });
    }
  }
  return problems;
}

function pagesIn(folder: string, found: string[] = []): string[] {
  if (!existsSync(folder)) return found;
  for (const entry of readdirSync(folder)) {
    const path = join(folder, entry);
    if (statSync(path).isDirectory()) pagesIn(path, found);
    else if (path.endsWith(".md")) found.push(path);
  }
  return found;
}

if (import.meta.main) {
  const named = process.argv.slice(2).map((file) => resolve(ROOT, file));
  const files = named.length > 0 ? named : pagesIn(join(ROOT, "docs", "learner"));
  const problems = files.flatMap((file) => {
    return auditProblems(relative(ROOT, file), readFileSync(file, "utf8"));
  });
  for (const problem of problems) {
    console.error(`${problem.file}:${problem.line}: ${problem.message}`);
  }
  if (problems.length > 0) {
    console.error(`text-audit: ${problems.length} lines tell the learner to write code.`);
    process.exit(1);
  }
  console.log(`text-audit: ${files.length} learner pages ask Claude to write the code.`);
}
