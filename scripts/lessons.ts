// bun scripts/lessons.ts [files...]: every lesson page has the same shape.
// It checks each docs/learner/NN-*.md page except 00-setup.md:
// - frontmatter with a title and a description
// - the five ## headings, in order, and no other ## heading
// - a ```prompt fence under "## 3. Hands-On Steps" (the learner never types code)
// - at least one ```mermaid block under "## 2. Picture & Mental Model"
// - no ordinal labels such as "lab one" or "step 3": lessons get reordered
// - every number under **Results:** in part 5 is in a docs/runs/*.json file, or is TBD-dry-run.
//   A number with no run file fails now. TBD-dry-run warns until the dry run day, then fails.
// Exit 1 on any error. Warnings print but do not fail.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { ROOT } from "./structure";

export const HEADINGS = [
  "## 1. Hook & Goal",
  "## 2. Picture & Mental Model",
  "## 3. Hands-On Steps",
  "## 4. Code Pointer",
  "## 5. Self-Check",
];

// The timed dry run fills every TBD-dry-run number. From this day on, one left over fails.
export const DRY_RUN_DAY = "2026-12-10";
export const NOT_YET_MEASURED = "TBD-dry-run";

export type Problem = { file: string; message: string; level: "error" | "warn" };

// One line of a page, with the fence it sits in ("" outside a fence, else the fence language).
export type Line = { text: string; fence: string; isFence: boolean };

// Split a page into lines and mark which fence each line sits in.
export function linesOf(markdown: string): Line[] {
  const lines: Line[] = [];
  let open = "";
  let openMarker = "";
  for (const text of markdown.split("\n")) {
    const marker = text.trim().match(/^`{3,}/)?.[0] ?? "";
    if (marker === "") {
      lines.push({ text, fence: open, isFence: false });
      continue;
    }
    if (openMarker === "") {
      openMarker = marker;
      open = text.trim().slice(marker.length).trim() || "text";
    } else if (marker.length >= openMarker.length) {
      openMarker = "";
      open = "";
    }
    lines.push({ text, fence: open, isFence: true });
  }
  return lines;
}

// The fields of the --- block at the top of a page.
export function frontmatterOf(markdown: string): Record<string, string> {
  const block = markdown.match(/^---\n([\s\S]*?)\n---/)?.[1];
  const fields: Record<string, string> = {};
  if (!block) return fields;
  for (const line of block.split("\n")) {
    const found = line.match(/^([A-Za-z_-]+):\s*(.*)$/);
    if (!found) continue;
    fields[found[1]] = found[2].replace(/^["']|["']$/g, "").trim();
  }
  return fields;
}

// The ## headings outside code, in page order.
export function headingsOf(markdown: string): string[] {
  const outside = linesOf(markdown).filter((line) => line.fence === "" && !line.isFence);
  const texts = outside.map((line) => line.text.trimEnd());
  return texts.filter((text) => /^## /.test(text));
}

// The lines under one ## heading, up to the next ## heading outside code.
export function sectionOf(markdown: string, heading: string): Line[] {
  const lines = linesOf(markdown);
  const isHeading = (line: Line) => line.fence === "" && /^## /.test(line.text);
  const start = lines.findIndex((line) => isHeading(line) && line.text.trimEnd() === heading);
  if (start < 0) return [];
  const rest = lines.slice(start + 1);
  const end = rest.findIndex(isHeading);
  return end < 0 ? rest : rest.slice(0, end);
}

const opensFence = (lines: Line[], language: string) =>
  lines.some((line) => line.isFence && line.fence === language);

function frontmatterProblems(markdown: string): string[] {
  const fields = frontmatterOf(markdown);
  const missing = ["title", "description"].filter((field) => !fields[field]);
  return missing.map((field) => `frontmatter has no ${field}`);
}

function headingProblems(markdown: string): string[] {
  const found = headingsOf(markdown);
  for (const [index, want] of HEADINGS.entries()) {
    const got = found[index];
    if (got === want) continue;
    if (got === undefined) return [`heading "${want}" is missing`];
    if (!found.includes(want)) return [`heading "${want}" is missing (found "${got}" there)`];
    return [`headings out of order: "${got}" stands where "${want}" belongs`];
  }
  const extra = found.slice(HEADINGS.length);
  return extra.map((heading) => `extra heading "${heading}": use ### under a listed heading`);
}

function fenceProblems(markdown: string): string[] {
  const problems: string[] = [];
  if (!opensFence(sectionOf(markdown, "## 3. Hands-On Steps"), "prompt")) {
    problems.push(
      '"## 3. Hands-On Steps" has no ```prompt fence: every step is a prompt to Claude',
    );
  }
  if (!opensFence(sectionOf(markdown, "## 2. Picture & Mental Model"), "mermaid")) {
    problems.push('"## 2. Picture & Mental Model" has no ```mermaid diagram');
  }
  return problems;
}

const NUMBER_WORDS = "one|two|three|four|five|six|seven|eight|nine|ten|\\d+";
const UNITS = "lab|lesson|module|step|part|chapter|unit|session|exercise";
const ORDINALS =
  "first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\\d+(?:st|nd|rd|th)";
const ORDINAL_LABELS = [
  new RegExp(`\\b(?:${UNITS})s?\\s+(?:${NUMBER_WORDS})\\b`, "gi"),
  new RegExp(`\\b(?:${ORDINALS}|last|previous)\\s+(?:${UNITS})\\b`, "gi"),
  new RegExp(`\\bnext\\s+(?:${UNITS})\\b[^.\\n]{0,12}\\d`, "gi"),
];

// Ordinal labels go stale when lessons move. Name the lesson instead.
export function ordinalProblems(markdown: string): string[] {
  // The five-part layout needs "### Step N:" headings, so those lines are not labels.
  const readable = linesOf(markdown).filter(
    (line) => !line.isFence && !/^### Step \d+:/.test(line.text),
  );
  const shown = readable.filter((line) => line.fence === "" || line.fence === "prompt");
  const text = shown.map((line) => line.text).join("\n");
  const hits = ORDINAL_LABELS.flatMap((pattern) => text.match(pattern) ?? []);
  return hits.map((hit) => `ordinal label "${hit}": name the lesson or the step instead`);
}

// Every number in any docs/runs/*.json file, at any depth.
export function runNumbers(root = ROOT): Set<number> {
  const folder = join(root, "docs", "runs");
  const numbers = new Set<number>();
  if (!existsSync(folder)) return numbers;
  const collect = (value: unknown): void => {
    if (typeof value === "number") numbers.add(value);
    else if (value && typeof value === "object") Object.values(value).forEach(collect);
  };
  for (const name of readdirSync(folder).filter((file) => file.endsWith(".json"))) {
    collect(JSON.parse(readFileSync(join(folder, name), "utf8")));
  }
  return numbers;
}

// Link targets and backticked paths are not claims; take them out before reading numbers.
function claimsIn(lines: Line[]): string {
  const prose = lines.filter((line) => line.fence === "" && !line.isFence);
  const text = prose.map((line) => line.text).join("\n");
  const noLinks = text.replace(/\]\([^)]*\)/g, "]");
  return noLinks.replace(/`[^`\n]*[/.][^`\n]*`/g, "");
}

function matchesRun(token: string, numbers: Set<number>): boolean {
  const value = Number(token.replace(/[,%]/g, ""));
  if (numbers.has(value)) return true;
  return token.endsWith("%") && numbers.has(value / 100);
}

export function resultProblems(markdown: string, numbers: Set<number>, today: string) {
  const check = sectionOf(markdown, "## 5. Self-Check");
  const start = check.findIndex((line) => line.text.trim() === "**Results:**");
  const end = check.findIndex((line) => line.text.trim() === "**Next:**");
  const results = end < 0 ? check.slice(start + 1) : check.slice(start + 1, end);
  const text = claimsIn(start < 0 ? [] : results);
  const problems: Omit<Problem, "file">[] = [];
  const unmatched = (text.match(/\d[\d,]*(?:\.\d+)?%?/g) ?? []).filter(
    (token) => !matchesRun(token, numbers),
  );
  for (const token of unmatched) {
    const message = `Results number "${token}" is in no docs/runs/*.json file`;
    problems.push({ level: "error", message: `${message}: use ${NOT_YET_MEASURED} or a run` });
  }
  const waiting = text.split(NOT_YET_MEASURED).length - 1;
  if (waiting > 0) {
    const level = today >= DRY_RUN_DAY ? "error" : "warn";
    const message = `${waiting} ${NOT_YET_MEASURED} left under Results`;
    problems.push({ level, message: `${message}; it fails from ${DRY_RUN_DAY}` });
  }
  return problems;
}

export function lessonProblems(
  file: string,
  markdown: string,
  numbers: Set<number>,
  today: string,
): Problem[] {
  const errors = [
    ...frontmatterProblems(markdown),
    ...headingProblems(markdown),
    ...fenceProblems(markdown),
    ...ordinalProblems(markdown),
  ];
  const problems: Problem[] = errors.map((message) => ({ file, message, level: "error" }));
  const results = resultProblems(markdown, numbers, today);
  return [...problems, ...results.map((problem) => ({ file, ...problem }))];
}

export const isLessonPage = (name: string) => /^\d\d-.+\.md$/.test(name) && name !== "00-setup.md";

export function lessonFiles(root = ROOT): string[] {
  const folder = join(root, "docs", "learner");
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter(isLessonPage)
    .sort()
    .map((name) => join(folder, name));
}

export const todayIso = () => new Date().toISOString().slice(0, 10);

if (import.meta.main) {
  const named = process.argv.slice(2).map((file) => resolve(ROOT, file));
  const files = named.length > 0 ? named : lessonFiles();
  const numbers = runNumbers();
  const today = todayIso();
  const problems = files.flatMap((file) => {
    return lessonProblems(relative(ROOT, file), readFileSync(file, "utf8"), numbers, today);
  });
  for (const problem of problems) {
    const label = problem.level === "error" ? "FAIL" : "warn";
    console.error(`${label}  ${problem.file}: ${problem.message}`);
  }
  const errors = problems.filter((problem) => problem.level === "error");
  if (errors.length > 0) {
    console.error(`lessons: ${errors.length} problems in ${files.length} lesson pages.`);
    process.exit(1);
  }
  console.log(`lessons: ${files.length} lesson pages have the full shape (today is ${today}).`);
}
