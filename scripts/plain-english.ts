// bun run plain-english: every page reads easily for a beginner
// whose first language is not English.
//
// Short sentences, everyday words, and an example on every teaching page.
// Code blocks, tables and headings are skipped: they are not sentences.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join, relative, resolve } from "node:path";
import { ROOT } from "./structure";

// A course for everyone (no code) can lower this in package.json: "plainEnglish": { "grade": 6 }.
const DEFAULT_READING_GRADE = 6;
const LONGEST_SENTENCE = 25;

const SKIPPED_FOLDERS = new Set([
  "node_modules",
  ".git",
  ".venv",
  "recordings",
  // A replay's run folder: machine output, git-ignored, rebuilt by bun run check.
  "replays",
  "research",
  "fixtures",
  "finished",
  "target",
  ".worktrees",
  "worktrees",
]);

// Pages for the people who build the course, not for learners.
const AUTHOR_PAGES = new Set(["STANDARD.md", "SPEC.md"]);

// Words that make a reader reach for a dictionary, and the everyday word to use instead.
const SIMPLER_WORDS: Record<string, string> = {
  utilize: "use",
  utilise: "use",
  facilitate: "help",
  commence: "start",
  terminate: "end or stop",
  subsequently: "then",
  approximately: "about",
  sufficient: "enough",
  "prior to": "before",
  "in order to": "to",
  numerous: "many",
  obtain: "get",
  endeavor: "try",
  ascertain: "find out",
  thereby: "so",
  hence: "so",
  thus: "so",
  whereas: "while",
  "e.g.": "for example",
  "i.e.": "that is",
  "etc.": "the full list",
  via: "through or with",
  paradigm: "way of working",
  robust: "strong, or say what it survives",
  "in terms of": "a plainer phrase",
  "it is worth noting": "nothing; just say it",
  basically: "nothing; cut it",
  simply: "nothing; cut it",
  obviously: "nothing; cut it",
  "just ": "nothing; cut it",
};

type Problem = { file: string; message: string };

function markdownFiles(folder: string, found: string[] = []): string[] {
  for (const entry of readdirSync(folder)) {
    if (SKIPPED_FOLDERS.has(entry)) continue;
    const path = join(folder, entry);
    if (statSync(path).isDirectory()) markdownFiles(path, found);
    else if (path.endsWith(".md") && !AUTHOR_PAGES.has(entry)) found.push(path);
  }
  return found;
}

// The fence that a line opens or closes a code block with, or "" for any other line.
function fenceOn(line: string): string {
  return line.trim().match(/^`{3,}/)?.[0] ?? "";
}

// Which fence is open after this line: "" outside a code block.
// A block closes only on a fence at least as long as the one that opened it,
// so a ```yaml block quoted inside a ````text block stays inside.
function openFenceAfter(line: string, openFence: string): string {
  const fence = fenceOn(line);
  if (openFence === "") return fence;
  if (fence.length >= openFence.length) return "";
  return openFence;
}

const COMMAND_WORDS = new Set([
  "bun",
  "bunx",
  "git",
  "claude",
  "npm",
  "npx",
  "pnpm",
  "yarn",
  "uv",
  "make",
  "pip",
  "python",
  "node",
  "fail",
  "pass",
  "error",
  "docker",
  "gh",
  "cd",
  "ls",
  "cat",
  "curl",
  "echo",
  "export",
  "cp",
  "mv",
  "mkdir",
  "rm",
]);
const MOST_WORDS_IN_CODE = 2;

const wordCount = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

// A span of 3 or more words with no command, path, flag, URL, file name or code in it is English.
function isBacktickedEnglish(inside: string): boolean {
  if (wordCount(inside) <= MOST_WORDS_IN_CODE) return false;
  if (/[/.(=$]|--/.test(inside) || inside.trim().startsWith("-")) return false;
  // "bun: command not found" and "FAIL ..." are output the learner sees, not English to rewrite.
  const [firstWord] = inside.trim().split(/\s+/);
  const commandName = firstWord.toLowerCase().replace(/:$/, "");
  return !COMMAND_WORDS.has(commandName);
}

// Every line outside a code fence, headings included, with command spans taken out.
function textOutsideCode(markdown: string): string {
  const kept: string[] = [];
  let openFence = "";
  for (const line of markdown.split("\n")) {
    const isFence = fenceOn(line) !== "";
    openFence = openFenceAfter(line, openFence);
    if (!isFence && openFence === "") kept.push(line);
  }
  const noCommands = kept.join("\n").replace(/`([^`\n]*)`/g, (span, inside) => {
    return isBacktickedEnglish(inside) ? span : "";
  });
  return noCommands.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
}

function backtickProblems(file: string, markdown: string): Problem[] {
  const spans = textOutsideCode(markdown).match(/`[^`\n]*`/g) ?? [];
  const message = "backticked English: say it in plain words, keep backticks for what you type";
  return spans.map((span) => ({ file, message: `${message} (${span})` }));
}

// Exact times go stale and make a learner feel slow. A rough word costs nothing.
const MINUTES = /\b\d+(?:\s*(?:-|to)\s*\d+)?\s*(?:minutes?|mins?)\b/gi;

function minutesProblems(file: string, markdown: string): Problem[] {
  const found = textOutsideCode(markdown).match(MINUTES) ?? [];
  const advice = "use a rough word like an evening";
  return found.map((text) => ({ file, message: `exact minutes "${text}": ${advice}` }));
}

// Lockfiles already pin versions. A page that repeats one goes out of date.
const TOOLS = "Bun|Node|Node\\.js|Python|Go|Java|Rust|Deno|npm|React|TypeScript|Docker|Claude|Git";
const VERSIONS = [
  /\bv\d+(?:\.\d+)*\b/g,
  /(?<![\d.-])(?!\d{4}\.)\d{1,3}\.\d+\.\d+(?![\d.]*\d{4})\b/g,
  new RegExp(`\\b(?:${TOOLS})\\s+v?\\d+(?:\\.\\d+)*\\b(?![/%])`, "g"),
  /\b[A-Z][A-Za-z]+\s+\d+\.\d+(?:\.\d+)*\b(?!%)/g,
];

function versionProblems(file: string, markdown: string): Problem[] {
  const text = textOutsideCode(markdown);
  const all = [...new Set(VERSIONS.flatMap((pattern) => text.match(pattern) ?? []))];
  // "Bun 1.3.2" also contains "1.3.2"; report the version once.
  const found = all.filter((one) => !all.some((other) => other !== one && other.includes(one)));
  const advice = 'say "install Bun", not the number';
  return found.map((text) => ({ file, message: `version number "${text}": ${advice}` }));
}

// A date makes a page feel old. Say what a thing is, not when it appeared.
const YEAR = "(?:20(?:1[5-9]|2\\d|3\\d))";
const MONTH = [
  "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?",
  "Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)",
].join("|");
const DATES = [
  new RegExp(`(?<![\\d./-])${YEAR}(?![\\d]|[./-]\\d)`, "g"),
  new RegExp(`\\b${MONTH}\\.?\\s+(?:\\d{1,2}(?:st|nd|rd|th)?\\b|${YEAR}\\b)`, "g"),
  new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH}\\b`, "g"),
  /\bas of\s+(?:\d|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b)/gi,
  /\blast updated\b/gi,
  /\bupdated on\b/gi,
  /\bnew in\s+\d{4}\b/gi,
  /\breleased in\b/gi,
];

function dateProblems(file: string, markdown: string): Problem[] {
  const text = textOutsideCode(markdown);
  const found = text.split("\n").flatMap((line) => {
    const hits = DATES.flatMap((pattern) => line.match(pattern) ?? []);
    return hits.length === 0 ? [] : [line];
  });
  return found.map((line) => ({
    file,
    message: `date in prose: say what it is, not when (${line.trim().slice(0, 40)})`,
  }));
}

// Keep only the lines a person reads as sentences.
export function proseOf(markdown: string): string {
  const proseLines: string[] = [];
  let openFence = "";
  for (const line of markdown.split("\n")) {
    const isFence = fenceOn(line) !== "";
    openFence = openFenceAfter(line, openFence);
    const isStructure = /^\s*(#|\||<|!\[|Expect:)/.test(line);
    if (!isFence && openFence === "" && !isStructure) proseLines.push(line);
  }
  // Inline code stays on one line, so a stray backtick cannot hide the paragraphs after it.
  // Code becomes "it". English inside a span stays, so it counts toward the grade.
  const withoutInlineCode = proseLines
    .join("\n")
    .replace(/`([^`\n]*)`/g, (_span, inside) =>
      isBacktickedEnglish(inside) || wordCount(inside) === 2 ? inside : "it",
    );
  return withoutInlineCode.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
}

export function sentencesOf(prose: string): string[] {
  const paragraphs = prose.split(/\n\s*\n|\n\s*[-*\d]+[.)]?\s/);
  const sentences = paragraphs.flatMap((paragraph) => paragraph.split(/(?<=[.!?:])\s+/));
  const tidied = sentences.map((sentence) => sentence.replace(/\s+/g, " ").trim());
  return tidied.filter(Boolean);
}

const wordsOf = (sentence: string) => sentence.match(/[A-Za-z][A-Za-z'-]*/g) ?? [];

export function syllablesIn(word: string): number {
  const lower = word.toLowerCase().replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "");
  const vowelGroups = lower.match(/[aeiouy]{1,2}/g);
  return Math.max(1, vowelGroups ? vowelGroups.length : 1);
}

// Flesch-Kincaid grade level: about the school year a reader needs to follow the text.
export function readingGrade(sentences: string[]): number {
  const words = sentences.flatMap(wordsOf);
  if (sentences.length === 0 || words.length === 0) return 0;
  const syllables = words.reduce((total, word) => total + syllablesIn(word), 0);
  const wordsPerSentence = words.length / sentences.length;
  const syllablesPerWord = syllables / words.length;
  return 0.39 * wordsPerSentence + 11.8 * syllablesPerWord - 15.59;
}

function isTeachingPage(file: string): boolean {
  const path = relative(ROOT, file);
  return /^docs\/learner\/\d\d-[^/]+\.md$/.test(path) || path === "README.md";
}

function hardWordProblems(file: string, prose: string): Problem[] {
  const problems: Problem[] = [];
  const lowerProse = ` ${prose.toLowerCase()} `;
  for (const [hardWord, simpler] of Object.entries(SIMPLER_WORDS)) {
    const escaped = hardWord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`[^a-z]${escaped}(?![a-z])`);
    if (pattern.test(lowerProse)) {
      problems.push({ file, message: `"${hardWord.trim()}": write ${simpler}` });
    }
  }
  return problems;
}

function sentenceProblems(file: string, sentences: string[]): Problem[] {
  const problems: Problem[] = [];
  for (const sentence of sentences) {
    const count = wordsOf(sentence).length;
    if (count > LONGEST_SENTENCE) {
      const opening = sentence.split(" ").slice(0, 8).join(" ");
      problems.push({ file, message: `${count}-word sentence "${opening}..."; split it` });
    }
  }
  return problems;
}

export function problemsIn(file: string, markdown: string, gradeLimit: number): Problem[] {
  const prose = proseOf(markdown);
  const sentences = sentencesOf(prose);
  const problems = [
    ...hardWordProblems(file, prose),
    ...sentenceProblems(file, sentences),
    ...backtickProblems(file, markdown),
    ...minutesProblems(file, markdown),
    ...versionProblems(file, markdown),
    ...dateProblems(file, markdown),
  ];

  const grade = readingGrade(sentences);
  if (sentences.length >= 5 && grade > gradeLimit) {
    const shown = grade.toFixed(1);
    const message = `reading grade ${shown}, above ${gradeLimit}; use shorter words`;
    problems.push({ file, message });
  }
  if (isTeachingPage(file) && !/\bfor example\b/i.test(markdown)) {
    problems.push({ file, message: 'no "For example": show one real case, not only the rule' });
  }
  return problems;
}

// A lesson page under docs/learner has five parts, in this order.
// This mirrors shapeProblems in the teach repo.
export const PARTS = [
  "1. Hook & Goal",
  "2. Picture & Mental Model",
  "3. Hands-On Steps",
  "4. Code Pointer",
  "5. Self-Check",
];
export const HOOK_HEADING = `## ${PARTS[0]}`;

function sectionsOf(text: string): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  let current: string | null = null;
  let fenced = false;
  for (const line of text.split("\n")) {
    if (line.startsWith("```")) fenced = !fenced;
    const heading = fenced ? null : /^## (.+)$/.exec(line);
    if (heading) {
      current = heading[1].trim();
      out[current] = [];
    } else if (current) out[current].push(line);
  }
  return out;
}

function hookMessages(hook: string): string[] {
  const messages: string[] = [];
  if (!/\*\*The problem:\*\*/.test(hook)) {
    messages.push(
      'part 1 needs a line that starts "**The problem:**" with the real fault a learner hits',
    );
  }
  if (!/\*\*Your goal:\*\*/.test(hook)) {
    messages.push(
      'part 1 needs a line that starts "**Your goal:**" with what the learner finishes with',
    );
  }
  return messages;
}

function pictureMessages(picture: string): string[] {
  const messages: string[] = [];
  const hasImage = /^!\[[^\]]*\]\([^)]+\)/m.test(picture);
  if (!hasImage && !/```mermaid/.test(picture)) {
    messages.push("part 2 needs one picture or diagram, with its caption under it");
  }
  const hasTable = /^\|.*\|\s*$/m.test(picture) && /^\|[\s:|-]+\|\s*$/m.test(picture);
  if (!hasTable) messages.push("part 2 needs a table that says what each piece shows");
  return messages;
}

function stepMessages(step: string): string[] {
  const messages: string[] = [];
  const title = step.split("\n")[0].trim();
  const short = title.slice(0, 40);
  if (!/^Step \d+: \S/.test(title)) {
    messages.push(`step heading "### ${short}" must read "### Step N: what you do"`);
  }
  if (!/\*\*Expect:\*\*/.test(step) && !/^Expect:/m.test(step)) {
    messages.push(`step "${short}" has no Expect line`);
  }
  if (!/\*\*Fix if stuck:\*\*/.test(step)) {
    messages.push(`step "${short}" has no "**Fix if stuck:**" line`);
  }
  return messages;
}

function checkMessages(check: string): string[] {
  const messages: string[] = [];
  if (!/\*\*Question:\*\*/.test(check)) messages.push('part 5 needs a "**Question:**" line');
  if (!/\*\*Answer:\*\*/.test(check)) messages.push('part 5 needs an "**Answer:**" line');
  return messages;
}

export function lessonShapeProblems(file: string, text: string): Problem[] {
  const sections = sectionsOf(text.replace(/^---\n[\s\S]*?\n---\n/, ""));
  const found = Object.keys(sections);
  if (found.join("|") !== PARTS.join("|")) {
    const want = PARTS.join('", "');
    const have = found.join('", "');
    const message = `the ## headings are "${have}"; a page has exactly "${want}", in order`;
    return [{ file, message }];
  }
  const body = (part: string) => sections[part].join("\n");
  const steps = body(PARTS[2]).split(/^### /m).slice(1);
  const messages = [
    ...hookMessages(body(PARTS[0])),
    ...pictureMessages(body(PARTS[1])),
    ...(steps.length === 0 ? ['part 3 needs at least one "### Step N: ..." heading'] : []),
    ...steps.flatMap(stepMessages),
    ...(/`[^`]+`/.test(body(PARTS[3]))
      ? []
      : ["part 4 names the files where this lives, in backticks"]),
    ...checkMessages(body(PARTS[4])),
  ];
  return messages.map((message) => ({ file, message }));
}

// Once one lesson page has the first heading, every lesson page needs all five parts.
// So a half moved repo fails and does not pass quietly.
function lessonPages(): string[] {
  const folder = join(ROOT, "docs", "learner");
  try {
    return readdirSync(folder)
      .filter((name) => /^\d\d-.*\.md$/.test(name))
      .map((name) => join(folder, name));
  } catch {
    return [];
  }
}

function fivePartRepo(): boolean {
  return lessonPages().some((file) => readFileSync(file, "utf8").includes(HOOK_HEADING));
}

function configuredGrade(): number {
  const packageJson = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
  const grade = packageJson.plainEnglish?.grade;
  return typeof grade === "number" ? grade : DEFAULT_READING_GRADE;
}

// The check tests itself first: code quoted inside a longer fence is never read as prose.
function fencesAreSkipped(): boolean {
  const sample = ["Intro.", "````text", "```yaml", "quoted: inside", "```", "````", "Outro."];
  return !proseOf(sample.join("\n")).includes("quoted");
}

if (import.meta.main) {
  if (!fencesAreSkipped()) {
    console.error("plain-english.ts reads quoted code as prose. Fix proseOf first.");
    process.exit(1);
  }
  const gradeLimit = configuredGrade();
  // Named files narrow the run (check:changed and the prose test). Author pages stay skipped.
  const named = process.argv.slice(2).map((file) => resolve(ROOT, file));
  const files =
    named.length > 0
      ? named.filter((file) => !AUTHOR_PAGES.has(basename(file)))
      : markdownFiles(ROOT);
  const readProblems = (file: string) => problemsIn(file, readFileSync(file, "utf8"), gradeLimit);
  const problemsInFile = readProblems;
  const lessons = new Set(lessonPages());
  const fiveParts = fivePartRepo();
  const problems = files.flatMap((file) => [
    ...problemsInFile(file),
    ...(fiveParts && lessons.has(file)
      ? lessonShapeProblems(file, readFileSync(file, "utf8"))
      : []),
  ]);
  for (const problem of problems) {
    console.error(`${relative(ROOT, problem.file)}: ${problem.message}`);
  }
  if (problems.length > 0) {
    console.error(`${problems.length} plain-English problems. See STANDARD.md, "Plain English".`);
    process.exit(1);
  }
  const summary = "Every page reads plainly: short sentences, everyday words";
  console.log(`${summary}, grade ${gradeLimit} or below.`);
}
