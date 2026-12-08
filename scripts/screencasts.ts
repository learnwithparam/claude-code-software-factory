// Every lesson page shows a real screencast: a GIF a reader can watch, with its .cast beside it.
// It reads only committed files, so it runs on any machine with no tmux, asciinema or agg.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { findSecret } from "./secret-shapes";
import { ROOT } from "./structure";

export const WIDEST_CAST = 100;
// Every real Claude Code screen opens with its name and version, such as "Claude Code v2.1.337".
export const CLAUDE_SCREEN = /Claude Code v\d+\.\d+/;
// Lessons whose screencast must show the real Claude Code screen, not only a command.
export const CLAUDE_LESSONS = ["02", "03", "04", "05", "06", "07"];

export type CastEvent = { time: number; code: string; data: string };
export type Cast = { columns: number; rows: number; events: CastEvent[] };

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function headerSize(header: Record<string, unknown>): { columns: unknown; rows: unknown } {
  if (header.version === 2) return { columns: header.width, rows: header.height };
  const term = (header.term ?? {}) as Record<string, unknown>;
  return { columns: term.cols, rows: term.rows };
}

// Reads an asciinema v2 or v3 file. v2 times count from the start; v3 times count from the
// event before. Both come back as seconds from the start. Throws a plain message when it is broken.
function parseHeader(headLine: string): { version: number; columns: number; rows: number } {
  let header: Record<string, unknown>;
  try {
    header = JSON.parse(headLine);
  } catch {
    throw new Error("the first line is not a JSON header");
  }
  if (header.version !== 2 && header.version !== 3) {
    throw new Error(`version is ${String(header.version)}, not 2 or 3`);
  }
  const { columns, rows } = headerSize(header);
  if (!isNumber(columns) || !isNumber(rows)) throw new Error("the header has no terminal size");
  return { version: header.version, columns, rows };
}

export function readCast(text: string): Cast {
  const [headLine = "", ...lines] = text.split("\n").filter((line) => line.trim() !== "");
  const { version, columns, rows } = parseHeader(headLine);
  const events: CastEvent[] = [];
  let clock = 0;
  for (const [index, line] of lines.entries()) {
    const event = parseEvent(line, index + 2);
    const time = version === 3 ? clock + event.time : event.time;
    if (time < clock) throw new Error(`line ${index + 2} goes back in time`);
    clock = time;
    events.push({ ...event, time });
  }
  if (events.length === 0) throw new Error("it has no events");
  return { columns, rows, events };
}

function parseEvent(line: string, lineNumber: number): CastEvent {
  let parsed: unknown;
  try {
    parsed = JSON.parse(line);
  } catch {
    throw new Error(`line ${lineNumber} is not JSON`);
  }
  if (!Array.isArray(parsed) || parsed.length !== 3) {
    throw new Error(`line ${lineNumber} is not a [time, code, data] event`);
  }
  const [time, code, data]: unknown[] = parsed;
  if (!isNumber(time) || typeof code !== "string") {
    throw new Error(`line ${lineNumber} is not a [time, code, data] event`);
  }
  if (typeof data !== "string") throw new Error(`line ${lineNumber} has no text`);
  return { time, code, data };
}

// Colour, cursor, title and character set codes. Built from parts, since the escape and bell
// characters cannot be typed in a regular expression literal.
const ESCAPE = String.fromCharCode(27);
const BELL = String.fromCharCode(7);
const COLOUR_OR_CURSOR = "\\[[0-?]*[ -/]*[@-~]";
const TITLE = `\\][^${BELL}${ESCAPE}]*(${BELL}|${ESCAPE}\\\\)`;
const CHARACTER_SET = "[()*+][0-9A-Za-z]";
const TERMINAL_CODES = new RegExp(
  `${ESCAPE}(${COLOUR_OR_CURSOR}|${TITLE}|${CHARACTER_SET}|[@-_])`,
  "g",
);

// What the screen printed, with colour and cursor codes taken out.
export function plainOutput(cast: Cast): string {
  const printed = cast.events.filter((event) => event.code === "o").map((event) => event.data);
  return printed.join("").replace(TERMINAL_CODES, "");
}

export function castProblems(name: string, text: string, lesson: string): string[] {
  let cast: Cast;
  try {
    cast = readCast(text);
  } catch (error) {
    return [`${name} is not a valid asciinema cast: ${(error as Error).message}`];
  }
  const problems: string[] = [];
  if (cast.columns > WIDEST_CAST) {
    problems.push(`${name} is ${cast.columns} columns wide; keep it at ${WIDEST_CAST} or less`);
  }
  const secret = findSecret(plainOutput(cast));
  if (secret) problems.push(`${name} shows ${secret}; record it again without it`);
  if (CLAUDE_LESSONS.includes(lesson) && !CLAUDE_SCREEN.test(plainOutput(cast))) {
    problems.push(`${name} shows no Claude Code screen; lesson ${lesson} must show Claude at work`);
  }
  return problems;
}

// The GIFs a page shows inline from docs/recordings. A link to a .cast does not count:
// GitHub cannot play one.
export function embeddedGifs(markdown: string): string[] {
  const embeds = markdown.matchAll(/!\[[^\]]*\]\(\.\.\/recordings\/([\w.-]+\.gif)\)/g);
  return [...embeds].map((match) => match[1] ?? "");
}

export const isLessonPage = (name: string) => /^0[0-8]-.+\.md$/.test(name);

function pageProblems(page: string, markdown: string, recordings: string): string[] {
  const gifs = embeddedGifs(markdown);
  if (gifs.length === 0)
    return [`${page} shows no screencast: embed ![...](../recordings/<name>.gif)`];
  const problems: string[] = [];
  for (const gif of gifs) {
    if (!existsSync(join(recordings, gif))) problems.push(`${page} shows ${gif}, which is missing`);
    const cast = gif.replace(/\.gif$/, ".cast");
    const castPath = join(recordings, cast);
    if (existsSync(castPath)) {
      problems.push(...castProblems(cast, readFileSync(castPath, "utf8"), page.slice(0, 2)));
    }
  }
  return problems;
}

function lonelyGifs(recordings: string): string[] {
  const files = existsSync(recordings) ? readdirSync(recordings) : [];
  const gifs = files.filter((file) => file.endsWith(".gif"));
  const lonely = gifs.filter((gif) => !files.includes(`${basename(gif, ".gif")}.cast`));
  return lonely.map((gif) => `${gif} has no ${basename(gif, ".gif")}.cast beside it`);
}

export function screencastProblems(root = ROOT): string[] {
  const learner = join(root, "docs", "learner");
  const recordings = join(root, "docs", "recordings");
  const pages = readdirSync(learner).filter(isLessonPage).sort();
  const problems = pages.flatMap((page) =>
    pageProblems(page, readFileSync(join(learner, page), "utf8"), recordings),
  );
  return [...problems, ...lonelyGifs(recordings)];
}

if (import.meta.main) {
  const problems = screencastProblems();
  for (const problem of problems) console.log(`  ${problem}`);
  if (problems.length > 0) {
    console.log(`screencasts: ${problems.length} problem(s)`);
    process.exit(1);
  }
  console.log("screencasts: every lesson page shows a real screencast.");
}
