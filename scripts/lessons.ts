// bun scripts/lessons.ts [files...]: every lesson page has the same shape.
// It checks each docs/learner/NN-*.md page except 00-setup.md:
// - frontmatter with a title and a description
// - teach's five ## headings, in order, and no other ## heading (scripts/learner-clarity.mjs
//   checks what goes inside each part; tests/docs/lessons.test.ts pins both lists together)
// - at least one ```prompt fence under the hands-on steps (the learner prompts, never types code)
// - at least one ```mermaid block under the picture part
// - no ordinal labels such as "lab one" or "step 3": lessons get reordered
// - every number under "### What we measured" is proved by a run key: the line ends with
//   <!-- run: NN-name.json#measures/turns #measures/files_changed -->, one key per number, in
//   order, from a run file of the page's own number. TBD-dry-run warns until the dry run day.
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
export const [HOOK, PICTURE, STEPS] = HEADINGS;
export const MEASURED = "### What we measured";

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

// The lines under one heading, up to the next heading of the same or a higher level outside code.
export function sectionOf(markdown: string, heading: string): Line[] {
  const lines = linesOf(markdown);
  const level = heading.indexOf(" ");
  const isHeading = (line: Line) =>
    line.fence === "" && new RegExp(`^#{1,${level}} `).test(line.text);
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
  if (!opensFence(sectionOf(markdown, STEPS), "prompt")) {
    problems.push(`"${STEPS}" has no \`\`\`prompt fence: every step is a prompt to Claude`);
  }
  if (!sectionOf(markdown, HOOK).some((line) => line.text.trimEnd() === MEASURED)) {
    problems.push(`"${HOOK}" has no "${MEASURED}": the before and after numbers of a real run`);
  }
  if (!opensFence(sectionOf(markdown, PICTURE), "mermaid")) {
    problems.push(`"${PICTURE}" has no \`\`\`mermaid diagram`);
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

// teach's layout numbers the steps inside one lesson as "### Step 1: ...". Those stay put when
// lessons move, so the heading itself is not an ordinal label.
const STEP_HEADING = /^### Step \d+: /;

// Ordinal labels go stale when lessons move. Name the lesson instead.
export function ordinalProblems(markdown: string): string[] {
  const readable = linesOf(markdown).filter(
    (line) => !line.isFence && !(line.fence === "" && STEP_HEADING.test(line.text)),
  );
  const shown = readable.filter((line) => line.fence === "" || line.fence === "prompt");
  const text = shown.map((line) => line.text).join("\n");
  const hits = ORDINAL_LABELS.flatMap((pattern) => text.match(pattern) ?? []);
  return hits.map((hit) => `ordinal label "${hit}": name the lesson or the step instead`);
}

// A run file's value at a key such as measures/turns, or undefined when the key is missing.
export function runValue(root: string, name: string, key: string): unknown {
  const path = join(root, "docs", "runs", name);
  if (!existsSync(path)) return undefined;
  let value: unknown = JSON.parse(readFileSync(path, "utf8"));
  for (const part of key.split("/")) {
    if (!value || typeof value !== "object") return undefined;
    value = (value as Record<string, unknown>)[part];
  }
  return value;
}

// Link targets, backticked paths and comments are not claims; take them out before reading numbers.
function claimsIn(text: string): string {
  const noComments = text.replace(/<!--[\s\S]*?-->/g, "");
  const noLinks = noComments.replace(/\]\([^)]*\)/g, "]");
  return noLinks.replace(/`[^`\n]*[/.][^`\n]*`/g, "");
}

const RUN_COMMENT = /<!--\s*run:\s*([^>]*?)\s*-->/;

// The keys a line names, each as a file and a path. "#key" reuses the file before it.
function runKeys(line: string): RunKey[] {
  const listed = line.match(RUN_COMMENT)?.[1]?.split(/\s+/).filter(Boolean) ?? [];
  let name = "";
  return listed.map((entry) => {
    const [file = "", key = ""] = entry.split("#");
    if (file) name = file;
    return { name, key };
  });
}

const sameNumber = (token: string, value: unknown) => {
  const shown = Number(token.replace(/[,%]/g, ""));
  if (typeof value !== "number") return false;
  return shown === value || (token.endsWith("%") && shown / 100 === value);
};

type RunKey = { name: string; key: string };

// Empty when the key proves the number, else what is wrong.
function keyProblem(token: string, cited: RunKey, page: string, root: string): string {
  if (page && !cited.name.startsWith(`${page}-`)) {
    return `Measured number "${token}" cites ${cited.name}, which is not a ${page}- run`;
  }
  const value = runValue(root, cited.name, cited.key);
  if (sameNumber(token, value)) return "";
  const found = value === undefined ? "no such key" : JSON.stringify(value);
  return `Measured number "${token}" does not match ${cited.name}#${cited.key} (${found})`;
}

// Each number on a measured line must be proved by the matching key of its run comment.
function lineProblems(line: string, page: string, root: string): string[] {
  const tokens = claimsIn(line).match(/\d[\d,]*(?:\.\d+)?%?/g) ?? [];
  const keys = runKeys(line);
  if (keys.length !== tokens.length) {
    const want = `${tokens.length} keys for ${tokens.join(", ") || "no numbers"}`;
    const fix = "add <!-- run: NN-file.json#key -->, one key per number";
    return [`Measured line names ${keys.length} run keys but needs ${want}: ${fix}`];
  }
  const empty = { name: "", key: "" };
  return tokens
    .map((token, index) => keyProblem(token, keys[index] ?? empty, page, root))
    .filter(Boolean);
}

export function resultProblems(markdown: string, page: string, root: string, today: string) {
  const prose = sectionOf(markdown, MEASURED).filter((line) => line.fence === "" && !line.isFence);
  const problems: Omit<Problem, "file">[] = prose.flatMap((line) =>
    lineProblems(line.text, page, root).map((message) => ({ level: "error" as const, message })),
  );
  const waiting =
    prose
      .map((line) => line.text)
      .join("\n")
      .split(NOT_YET_MEASURED).length - 1;
  if (waiting > 0) {
    const level = today >= DRY_RUN_DAY ? "error" : "warn";
    const message = `${waiting} ${NOT_YET_MEASURED} left under "${MEASURED}"`;
    problems.push({ level, message: `${message}; it fails from ${DRY_RUN_DAY}` });
  }
  return problems;
}

// The page number, such as 08 for 08-capstone.md; empty for a page with no number.
export const pageNumber = (file: string) =>
  file
    .split("/")
    .at(-1)
    ?.match(/^(\d\d)-/)?.[1] ?? "";

export function lessonProblems(
  file: string,
  markdown: string,
  root: string,
  today: string,
): Problem[] {
  const errors = [
    ...frontmatterProblems(markdown),
    ...headingProblems(markdown),
    ...fenceProblems(markdown),
    ...ordinalProblems(markdown),
  ];
  const problems: Problem[] = errors.map((message) => ({ file, message, level: "error" }));
  const results = resultProblems(markdown, pageNumber(file), root, today);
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
  const today = todayIso();
  const problems = files.flatMap((file) => {
    return lessonProblems(relative(ROOT, file), readFileSync(file, "utf8"), ROOT, today);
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
