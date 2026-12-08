// Checkpoint 02, Project Memory: Claude loads a short root file at launch, an area's CLAUDE.md
// when it touches that folder, and a rules file when it touches a file its paths: list matches.
// Every path the memory names is real. See code.claude.com/docs/en/memory.
import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { checkRecording, hashListed, readManifest } from "../factory/recordings";
import { has, type Rule, read, readJson } from "./lib/rule";

const ROOT_LIMIT = 70;
const AREAS = ["apps/web/CLAUDE.md", "services/api/CLAUDE.md"];
// Course terms first, then the app's own words.
const TERMS = [
  "handoff file",
  "human gate",
  "holdout",
  "checkpoint",
  "change type",
  "risk tier",
  "workspace",
  "issue",
  "issue state",
  "cycle",
  "webhook",
  "outbox",
];
const PERSONAL = ["CLAUDE.local.md", ".claude/settings.local.json"];
const MEMORY_FILES = [
  "CLAUDE.md",
  "apps/web/CLAUDE.md",
  "services/api/CLAUDE.md",
  "services/sync-worker/CLAUDE.md",
  "packages/filter/CLAUDE.md",
  "crates/ilinear-engine/CLAUDE.md",
];

const lineCount = (text: string) =>
  text.split("\n").filter((line, index, all) => {
    return index < all.length - 1 || line !== "";
  }).length;

function rulesFiles(dir: string): string[] {
  const folder = join(dir, ".claude/rules");
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((name) => name.endsWith(".md"))
    .map((name) => `.claude/rules/${name}`);
}

// A backticked word with a slash in it that names a file or folder, not a URL, glob or route.
function namedPaths(text: string): string[] {
  const found = [...text.matchAll(/`([^`\s]+\/[^`\s]*)`/g)].map((match) => match[1] ?? "");
  return found.filter((path) => !/^\/|:\/\/|[*<>{}]/.test(path));
}

// Paths a memory file names that exist neither next to it nor from the repo root.
function stalePaths(dir: string): string[] {
  const files = [...MEMORY_FILES, ...rulesFiles(dir)].filter((file) => has(dir, file));
  const stale: string[] = [];
  for (const file of files) {
    for (const path of namedPaths(read(dir, file))) {
      const clean = path.replace(/\/$/, "");
      const near = join(dir, dirname(file), clean);
      if (!existsSync(near) && !existsSync(join(dir, clean))) stale.push(`${file}: ${path}`);
    }
  }
  return stale;
}

// The frontmatter keys of a rules file. Claude Code reads paths: and ignores every other key.
function onlyPaths(text: string): boolean {
  const frontmatter = text.match(/^---\n([\s\S]*?)\n---/)?.[1];
  if (!frontmatter) return false;
  const keys = [...frontmatter.matchAll(/^([A-Za-z_-]+):/gm)].map((match) => match[1]);
  return keys.length === 1 && keys[0] === "paths";
}

function rationalizationRows(text: string): number {
  const section = text.split(/^## Rationalizations\s*$/m)[1]?.split(/^## /m)[0] ?? "";
  const lines = section.split("\n");
  const rows = lines.filter((line) => line.trim().startsWith("|"));
  // The header row and the --- row are not excuses.
  return Math.max(0, rows.length - 2);
}

const LOAD_RUN = "docs/runs/02-memory-load.json";
type Loaded = { file: string; lines: number };
type LoadCount = { files?: number; lines?: number };

// One saved side of the load pair: its stream and its instructions log are both hashed, and the
// run file's counts are the log's own.
function savedLoad(dir: string, checkpoint: "01" | "02"): Loaded[] | null {
  const recordings = join(dir, "finished/recordings");
  const folder = `memory/load-${checkpoint}`;
  if (!checkRecording(recordings, `${folder}/load-run.jsonl`).ok) return null;
  const log = `${folder}/instructions.jsonl`;
  if (!has(dir, `finished/recordings/${log}`)) return null;
  if (hashListed(recordings, log, readManifest(recordings))) return null;
  const text = read(dir, `finished/recordings/${log}`);
  const loaded = text
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as Loaded);
  const count = readJson<{ load_pair?: Record<string, LoadCount> }>(dir, LOAD_RUN)?.load_pair?.[
    `at${checkpoint}`
  ];
  const lines = loaded.reduce((sum, file) => sum + file.lines, 0);
  return count?.files === loaded.length && count.lines === lines ? loaded : null;
}

function loadDrops(dir: string): boolean {
  const before = savedLoad(dir, "01");
  const after = savedLoad(dir, "02");
  if (!before || !after) return false;
  const lines = (side: Loaded[]) => side.reduce((sum, file) => sum + file.lines, 0);
  const rootBefore = before.find((file) => file.file === "CLAUDE.md")?.lines ?? 0;
  const webAfter = after.some((file) => file.file.startsWith("apps/web/"));
  return rootBefore >= 700 && !webAfter && lines(after) < lines(before);
}

const rules: Rule[] = [
  {
    says: `the root CLAUDE.md is under ${ROOT_LIMIT} lines`,
    kind: "presence",
    test: (dir) => has(dir, "CLAUDE.md") && lineCount(read(dir, "CLAUDE.md")) < ROOT_LIMIT,
    tryNext: "Ask Claude to move rules for one area into that area's own CLAUDE.md",
  },
  {
    says: "apps/web and services/api each have their own CLAUDE.md",
    kind: "presence",
    test: (dir) => AREAS.every((file) => has(dir, file)),
    tryNext: "Ask Claude which rules in the root file only matter for the web app or the api",
  },
  {
    says: "every .claude/rules file has a paths: list and no other frontmatter key",
    kind: "presence",
    test: (dir) => {
      const files = rulesFiles(dir);
      return files.length > 0 && files.every((file) => onlyPaths(read(dir, file)));
    },
    tryNext:
      "Claude Code reads only paths: in a rule. A globs: key is ignored and the rule loads always",
  },
  {
    says: "every path the memory files name really exists",
    kind: "presence",
    test: (dir) => has(dir, "CLAUDE.md") && stalePaths(dir).length === 0,
    tryNext: "Ask Claude to check each backticked path in the CLAUDE.md files against the repo",
  },
  {
    says: "the root CLAUDE.md gives the exact command to run one test file",
    kind: "presence",
    test: (dir) => /^bun test \.\/\S+\.test\.ts/m.test(read(dir, "CLAUDE.md")),
    tryNext: "Ask Claude how to run a single test file here, and add that line under Commands",
  },
  {
    says: "personal files stay out of git: CLAUDE.local.md and .claude/settings.local.json",
    kind: "presence",
    test: (dir) => {
      const ignored = read(dir, ".gitignore").split("\n");
      return PERSONAL.every((file) => ignored.includes(file));
    },
    tryNext: "Ask Claude to add CLAUDE.local.md and .claude/settings.local.json to .gitignore",
  },
  {
    says: `.ai-sdlc/GLOSSARY.md defines all ${TERMS.length} terms, one ## heading each`,
    kind: "presence",
    test: (dir) => {
      const text = read(dir, ".ai-sdlc/GLOSSARY.md").toLowerCase();
      return TERMS.every((term) => text.includes(`## ${term}\n`));
    },
    tryNext: "Compare the ## headings in GLOSSARY.md with the terms on the lesson page",
  },
  {
    says: "the root CLAUDE.md has Compact instructions: spec, failing output, decisions",
    kind: "presence",
    test: (dir) => {
      const text = read(dir, "CLAUDE.md");
      const section = text.split(/^## Compact instructions\s*$/m)[1]?.split(/^## /m)[0] ?? "";
      return ["spec", "failing output", "decisions"].every((part) => section.includes(part));
    },
    tryNext: "Ask Claude to add a ## Compact instructions section to the root CLAUDE.md",
  },
  {
    says: ".ai-sdlc/CODING_STANDARDS.md has a Rationalizations table with at least 3 excuses",
    kind: "presence",
    test: (dir) => rationalizationRows(read(dir, ".ai-sdlc/CODING_STANDARDS.md")) >= 3,
    tryNext: "Ask Claude for three excuses an agent gives to skip a test, and why each is wrong",
  },
  {
    says: "for the same api edit, 02 loads no apps/web memory and fewer lines than 01's root",
    kind: "behavioral",
    test: loadDrops,
    tryNext: "Read finished/recordings/memory/load-01 and load-02: instructions.jsonl in each",
  },
];

export default rules;
