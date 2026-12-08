// Every sentence on a learner page that says how Claude Code behaves
// links the docs page that backs it.
// Each claim was read against code.claude.com/docs before it went in this table.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../../scripts/structure";

const DOCS = "https://code.claude.com/docs/en/";

type Claim = { page: string; says: string; url: string };

const CLAIMS: Claim[] = [
  {
    page: "01-blueprint.md",
    says: "can save a script that starts many sub-agents in a `.claude/workflows/` folder.",
    url: `${DOCS}workflows#save-the-workflow-for-reuse`,
  },
  {
    page: "02-memory.md",
    says: "Claude Code reads CLAUDE.md at the start of every session.",
    url: `${DOCS}memory#claude-md-files`,
  },
  {
    page: "02-memory.md",
    says: "Claude Code reads no other key in a rules file.",
    url: `${DOCS}memory#rule-frontmatter-reference`,
  },
  {
    page: "02-memory.md",
    says: "Claude Code would ignore that key and load the rule in every session.",
    url: `${DOCS}memory#rule-frontmatter-reference`,
  },
  {
    page: "04-skills.md",
    says: "At the start of a session, Claude sees only each skill's name and description.",
    url: `${DOCS}skills`,
  },
  {
    page: "04-skills.md",
    says: "runs a command before Claude reads the skill, and puts its output in the text.",
    url: `${DOCS}skills#inject-dynamic-context`,
  },
  {
    page: "04-skills.md",
    says: "To block a tool, use `disallowed-tools`",
    url: `${DOCS}skills#frontmatter-reference`,
  },
  {
    page: "05-boundaries.md",
    says: "also stops `cat holdout/x`",
    url: `${DOCS}permissions#read-and-edit`,
  },
  {
    page: "05-boundaries.md",
    says: "Claude Code still checks the deny rules, whatever the hook says.",
    url: `${DOCS}hooks#pretooluse-decision-control`,
  },
  {
    page: "05-boundaries.md",
    says: "Claude Code reloads settings when the file changes",
    url: `${DOCS}settings#when-edits-take-effect`,
  },
  {
    page: "05-boundaries.md",
    says: "can run Bash in a sandbox that limits files and network at the system level.",
    url: `${DOCS}sandboxing`,
  },
  {
    page: "06-subagents.md",
    says: "a sub-agent in the background cannot stop and ask you",
    url: `${DOCS}sub-agents#run-subagents-in-foreground-or-background`,
  },
  {
    page: "06-subagents.md",
    says: "Claude Code copies only the ignored files that `.worktreeinclude` names.",
    url: `${DOCS}worktrees`,
  },
  {
    page: "06-subagents.md",
    says: "does not load that worktree's own CLAUDE.md or `.claude/rules/`",
    url: `${DOCS}worktrees#isolate-subagents-with-worktrees`,
  },
  {
    page: "06-subagents.md",
    says: "Claude Code picks up agent file changes within a few seconds.",
    url: `${DOCS}sub-agents#write-subagent-files`,
  },
  {
    page: "07-gates.md",
    says: "If it exits with code 2, Claude does not stop.",
    url: `${DOCS}hooks#exit-code-2`,
  },
  {
    page: "07-gates.md",
    says: "Claude Code has its own limit too: after eight blocks in a row it ends the turn.",
    url: `${DOCS}hooks#stop-input`,
  },
  {
    page: "07-gates.md",
    says: "When the hook exits 2, what it prints on stderr reaches Claude.",
    url: `${DOCS}hooks#exit-code-2`,
  },
  {
    page: "07-gates.md",
    says: "A PreToolUse hook can also answer with JSON",
    url: `${DOCS}permissions#extend-permissions-with-hooks`,
  },
  {
    page: "07-gates.md",
    says: "Claude Code picks up hook changes while it runs.",
    url: `${DOCS}hooks#disable-or-remove-hooks`,
  },
  {
    page: "07-gates.md",
    says: "It skips the hooks in settings files.",
    url: `${DOCS}headless#start-faster-with-bare-mode`,
  },
  {
    page: "08-capstone.md",
    says: "With `--permission-mode dontAsk`, any call that would ask you is denied.",
    url: `${DOCS}permission-modes#allow-only-pre-approved-tools-with-dontask-mode`,
  },
];

// A sentence that names Claude Code and says what it does is a claim about the product.
const CLAIM_SHAPE =
  /\bClaude Code (?:\w+ )?(?:reads|reloads|loads|picks up|copies|checks|would|has its own|ends)\b/;
const MORE_SHAPE = /\bClaude Code (?:\w+ )?(?:runs|blocks|denies|asks|can|saves)\b/;

function sentences(text: string): string[] {
  let inFence = false;
  const found: string[] = [];
  for (const line of text.split("\n")) {
    if (line.startsWith("```")) inFence = !inFence;
    if (inFence) continue;
    found.push(...line.split(/(?<=\.)\s+/));
  }
  return found;
}

export function unsourced(page: string, text: string): string[] {
  const claims = CLAIMS.filter((claim) => claim.page === page);
  const isCovered = (sentence: string) =>
    claims.some((claim) => sentence.includes(claim.says) || claim.says.includes(sentence));
  return sentences(text).filter(
    (sentence) => (CLAIM_SHAPE.test(sentence) || MORE_SHAPE.test(sentence)) && !isCovered(sentence),
  );
}

const learner = join(ROOT, "docs/learner");
const pages = readdirSync(learner).filter((name) => name.endsWith(".md"));
const read = (page: string) => readFileSync(join(learner, page), "utf8");

describe("docs claims", () => {
  test("every Claude Code claim has a docs link", () => {
    const missing = pages.flatMap((page) =>
      unsourced(page, read(page)).map((line) => `${page}: ${line}`),
    );
    expect(missing).toEqual([]);
  });

  test("each claim in the table is still on its page", () => {
    const gone = CLAIMS.filter((claim) => !read(claim.page).includes(claim.says));
    expect(gone.map((claim) => `${claim.page}: ${claim.says}`)).toEqual([]);
  });

  test("each claim links a page of the Claude Code docs", () => {
    expect(CLAIMS.filter((claim) => !claim.url.startsWith(DOCS))).toEqual([]);
  });

  test("a new Claude Code sentence with no link fails", () => {
    const text = "Intro.\nClaude Code loads every skill body at the start.\n";
    expect(unsourced("04-skills.md", text)).toEqual([
      "Claude Code loads every skill body at the start.",
    ]);
  });
});
