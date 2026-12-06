// bun scripts/syllabus.ts [--check]: writes syllabus.json, the outline the course platform imports.
// It is made from two sources and never edited by hand:
// - docs/learner/NN-*.md pages: each lands in the module with the same number.
// - backlog/ILI-*.md tickets: each lands under the lesson its "lesson:" field names.
//   Homework tickets get their own Homework module.
// The modules follow the Maven agenda, in order. A page or ticket that fits no module fails.
// --check (part of bun run check) exits 1 when the committed file is stale or invalid.
// Staleness ignores source.sha, which is only the commit the file was made on.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { frontmatterOf } from "./lessons";
import { ROOT } from "./structure";

const REPO = "learnwithparam/claude-code-software-factory";
const FILE = join(ROOT, "syllabus.json");
const KEY = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const HOMEWORK = "Homework";

// The Maven agenda: number, checkpoint tag, the lesson name tickets use, and the live minutes.
export const MODULES = [
  { number: "00", tag: "00-start", lesson: "Pre-work", minutes: 60 },
  { number: "01", tag: "01-blueprint", lesson: "Factory Blueprint", minutes: 30 },
  { number: "02", tag: "02-memory", lesson: "Project Memory with CLAUDE.md", minutes: 40 },
  { number: "03", tag: "03-specs", lesson: "Agent-Readable Specs and Plans", minutes: 50 },
  { number: "04", tag: "04-skills", lesson: "Custom Skills and Slash Commands", minutes: 40 },
  { number: "05", tag: "05-boundaries", lesson: "Tool Boundaries and Safety Hooks", minutes: 45 },
  { number: "06", tag: "06-subagents", lesson: "Parallel Sub-Agents with Worktrees", minutes: 50 },
  { number: "07", tag: "07-gates", lesson: "Deterministic Verification Gates", minutes: 50 },
  { number: "08", tag: "08-capstone", lesson: "Capstone Sprint from Issue to PR", minutes: 80 },
];

export const LESSON_NAMES = [...MODULES.map((module) => module.lesson), HOMEWORK];

type Item = Record<string, unknown>;
type Unit = { key: string; title: string; items: Item[] };
type Module = { key: string; title: string; units: Unit[] };
export type Tree = { modules: Module[] };
type Syllabus = { source: { repo: string; ref: string; sha: string }; tree: Tree };

function fail(message: string): never {
  throw new Error(message);
}

type Ticket = { id: string; title: string; lesson: string; note: string };

// "Capstone Sprint from Issue to PR (fallback ticket)" is the capstone lesson, with a note.
export function readTicket(name: string, text: string): Ticket {
  const fields = frontmatterOf(text);
  const lessonField = fields.lesson ?? fail(`backlog/${name}: no lesson field`);
  const found = lessonField.match(/^(.*?)\s*(?:\((.*)\))?$/);
  const lesson = found?.[1] ?? lessonField;
  if (!LESSON_NAMES.includes(lesson)) {
    fail(`backlog/${name}: lesson "${lesson}" is not a module. Use one of: ${LESSON_NAMES}`);
  }
  return { id: fields.id ?? name, title: fields.title ?? name, lesson, note: found?.[2] ?? "" };
}

function tickets(root: string): Ticket[] {
  const folder = join(root, "backlog");
  const names = readdirSync(folder).filter((name) => /^ILI-\d+[a-z]?\.md$/.test(name));
  const sorted = names.sort((left, right) => left.localeCompare(right, "en", { numeric: true }));
  return sorted.map((name) => readTicket(name, readFileSync(join(folder, name), "utf8")));
}

function ticketItem(ticket: Ticket): Item {
  const note = ticket.note ? ` This is the ${ticket.note}.` : "";
  const grader = `Its hidden test grades it: \`bun run holdout ${ticket.id}\`.`;
  return {
    key: ticket.id.toLowerCase(),
    kind: "task",
    title: `${ticket.id}: ${ticket.title}`,
    body_md: `Read [the ticket](backlog/${ticket.id}.md).${note} ${grader}`,
    proof: { kind: "holdout" },
  };
}

function pageItem(file: string, root: string, tag: string, minutes: number): Item {
  const fields = frontmatterOf(readFileSync(join(root, "docs", "learner", file), "utf8"));
  const slug = file.replace(/\.md$/, "");
  const tagLine = `Jump to the finished state with \`git checkout checkpoint/${tag}\`.`;
  return {
    key: `lab-${slug}`,
    kind: "lab",
    title: fields.title || fail(`docs/learner/${file}: no title in its frontmatter`),
    minutes,
    body_md: `Read [the lesson](docs/learner/${file}), then prompt Claude to build it. ${tagLine}`,
    lab: { slug, repo_path: `checkpoint/${tag}` },
    proof: { kind: "check" },
    rubric_key: "cohort",
  };
}

function pages(root: string): string[] {
  const folder = join(root, "docs", "learner");
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((name) => /^\d\d-.+\.md$/.test(name))
    .sort();
}

function moduleFor(entry: (typeof MODULES)[number], files: string[], all: Ticket[], root: string) {
  const units: Unit[] = [];
  const page = files.find((file) => file.startsWith(`${entry.number}-`));
  if (page) {
    const item = pageItem(page, root, entry.tag, entry.minutes);
    units.push({ key: `m${entry.number}-lesson`, title: "Lesson", items: [item] });
  }
  const own = all.filter((ticket) => ticket.lesson === entry.lesson).map(ticketItem);
  if (own.length > 0) units.push({ key: `m${entry.number}-tickets`, title: "Tickets", items: own });
  return { key: `m${entry.number}`, title: entry.lesson, units };
}

export function buildTree(root = ROOT): Tree {
  const files = pages(root);
  for (const file of files) {
    const homes = MODULES.filter((entry) => file.startsWith(`${entry.number}-`));
    if (homes.length !== 1) fail(`docs/learner/${file}: its number matches no module in MODULES`);
  }
  const all = tickets(root);
  const modules = MODULES.map((entry) => moduleFor(entry, files, all, root));
  const homework = all.filter((ticket) => ticket.lesson === HOMEWORK).map(ticketItem);
  modules.push({
    key: "homework",
    title: HOMEWORK,
    units: [{ key: "homework-tickets", title: HOMEWORK, items: homework }],
  });
  return { modules: modules.filter((module) => module.units.length > 0) };
}

const ITEM_FIELDS = new Set(["key", "kind", "title", "minutes", "body_md", "lab", "proof"]);

function itemProblems(item: Item): string[] {
  const problems: string[] = [];
  for (const field of Object.keys(item)) {
    if (!ITEM_FIELDS.has(field) && field !== "rubric_key") {
      problems.push(`item ${item.key}: field ${field} not allowed`);
    }
  }
  if (!["lab", "task", "reading"].includes(String(item.kind))) {
    problems.push(`item ${item.key}: bad kind`);
  }
  return problems;
}

export function problems(document: Syllabus): string[] {
  const found: string[] = [];
  const keys = new Set<string>();
  const seen = (key: unknown, where: string) => {
    if (typeof key !== "string" || !KEY.test(key)) found.push(`${where}: bad key`);
    else if (keys.has(key)) found.push(`${where}: duplicate key ${key}`);
    else keys.add(key);
  };
  if (document.source?.repo !== REPO || document.source.ref !== "main") {
    found.push("source: want this repo and ref main");
  }
  for (const module of document.tree.modules) {
    seen(module.key, `module ${module.key}`);
    for (const unit of module.units) {
      seen(unit.key, `unit ${unit.key}`);
      for (const item of unit.items) seen(item.key, `item ${item.key}`);
      found.push(...unit.items.flatMap(itemProblems));
    }
  }
  if (/[–—]/.test(JSON.stringify(document))) found.push("no em or en dashes");
  return found;
}

function headSha(): string {
  const result = Bun.spawnSync(["git", "rev-parse", "HEAD"], { cwd: ROOT });
  return result.stdout.toString().trim();
}

function check(): void {
  if (!existsSync(FILE)) fail("syllabus.json is missing. Run: bun run syllabus");
  const current: Syllabus = JSON.parse(readFileSync(FILE, "utf8"));
  const found = problems(current);
  if (!isDeepStrictEqual(current.tree, buildTree())) {
    found.push("syllabus.json is stale or edited by hand. Run: bun run syllabus");
  }
  if (found.length > 0) fail(found.join("\n"));
  console.log("syllabus.json is current: made from docs/learner and backlog.");
}

function write(): void {
  const document: Syllabus = {
    source: { repo: REPO, ref: "main", sha: headSha() },
    tree: buildTree(),
  };
  const found = problems(document);
  if (found.length > 0) fail(found.join("\n"));
  writeFileSync(FILE, `${JSON.stringify(document, null, 2)}\n`);
  console.log(`wrote syllabus.json: ${document.tree.modules.length} modules`);
}

if (import.meta.main) {
  try {
    if (process.argv.includes("--check")) check();
    else write();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
