// Checkpoint 02, Project Memory: Claude loads a short root file, plus only the rules for the
// area and the kind of file it is working on. Every path the memory names is real.
import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { has, type Rule, read } from "./lib/rule";

const ROOT_LIMIT = 70;
const AREAS = ["apps/web/CLAUDE.md", "services/api/CLAUDE.md"];
const TERMS = ["handoff file", "human gate", "holdout", "checkpoint", "change type", "risk tier"];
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

function rationalizationRows(text: string): number {
  const section = text.split(/^## Rationalizations\s*$/m)[1]?.split(/^## /m)[0] ?? "";
  const lines = section.split("\n");
  const rows = lines.filter((line) => line.trim().startsWith("|"));
  // The header row and the --- row are not excuses.
  return Math.max(0, rows.length - 2);
}

const rules: Rule[] = [
  {
    says: `the root CLAUDE.md is under ${ROOT_LIMIT} lines`,
    test: (dir) => has(dir, "CLAUDE.md") && lineCount(read(dir, "CLAUDE.md")) < ROOT_LIMIT,
    tryNext: "Ask Claude to move rules for one area into that area's own CLAUDE.md",
  },
  {
    says: "apps/web and services/api each have their own CLAUDE.md",
    test: (dir) => AREAS.every((file) => has(dir, file)),
    tryNext: "Ask Claude which rules in the root file only matter for the web app or the api",
  },
  {
    says: "every .claude/rules file names the files it applies to in a paths: list",
    test: (dir) => {
      const files = rulesFiles(dir);
      return (
        files.length > 0 && files.every((file) => /^---\n[\s\S]*?^paths:/m.test(read(dir, file)))
      );
    },
    tryNext: "Open a rules file and check its frontmatter starts with --- and has paths:",
  },
  {
    says: "every path the memory files name really exists",
    test: (dir) => has(dir, "CLAUDE.md") && stalePaths(dir).length === 0,
    tryNext: "Ask Claude to check each backticked path in the CLAUDE.md files against the repo",
  },
  {
    says: "the root CLAUDE.md says what to keep when the context is summarized",
    test: (dir) => /^# Compact instructions/m.test(read(dir, "CLAUDE.md")),
    tryNext: "Ask Claude to add a # Compact instructions section to the root CLAUDE.md",
  },
  {
    says: `.ai-sdlc/GLOSSARY.md defines all ${TERMS.length} terms, one ## heading each`,
    test: (dir) => {
      const text = read(dir, ".ai-sdlc/GLOSSARY.md").toLowerCase();
      return TERMS.every((term) => text.includes(`## ${term}\n`));
    },
    tryNext: "Compare the ## headings in GLOSSARY.md with the six terms on the lesson page",
  },
  {
    says: ".ai-sdlc/CODING_STANDARDS.md has a Rationalizations table with at least 3 excuses",
    test: (dir) => rationalizationRows(read(dir, ".ai-sdlc/CODING_STANDARDS.md")) >= 3,
    tryNext: "Ask Claude for three excuses an agent gives to skip a test, and why each is wrong",
  },
];

export default rules;
