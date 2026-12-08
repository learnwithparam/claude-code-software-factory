---
title: "Project Memory with CLAUDE.md"
description: "Split one long memory file into short files, so Claude loads only the rules that fit the task."
---

# Project Memory with CLAUDE.md

Claude Code reads CLAUDE.md at the start of every session. That file is the project's memory. This lesson makes the memory short, true and split by area, so each task loads only what it needs.

## 1. Hook & Goal

**The problem:** At `checkpoint/01-blueprint` the repo ships a root CLAUDE.md that grew the way real ones do. Every team added a section and no one took one out. Open it and count.

```bash
wc -l CLAUDE.md
```

It is 732 lines long. Now ask Claude for almost nothing, with no tools and no files to read.

```prompt
Reply with the single word OK.
```

Claude still loads the whole file first. Every session pays for it, even a session about one css line. Worse, the file names paths that are gone. For example, it points to `src/routes/` at the root, which does not exist. Claude trusts the file, looks there, and wastes turns.

**Project memory** is what Claude reads before your first word: CLAUDE.md files and rules files. A long memory costs a developer slower, pricier sessions. It costs a lead rules that no one can check. It costs a manager a bill that grows with every section.

**Your goal:**

- A root CLAUDE.md under 70 lines. The docs say keep each file under 200 lines, because longer files cost context and Claude follows them less well. Keep only what Claude cannot learn by reading the repo: the commands, the exact way to run one test file, the rules for the whole repo, and the gotchas that mislead.
- No file layout in the root. Claude reads the folders itself.
- A CLAUDE.md in each area with its own rules: `apps/web`, `services/api`, `services/sync-worker`, `packages/filter` and `crates/ilinear-engine`. Claude loads one only when it reads or edits a file in that folder.
- Rules files in `.claude/rules/`, one per kind of file: tests, browser tests, learner docs and backlog tickets. Each starts with a `paths:` list, and nothing else. Claude Code reads no other key in a rules file.
- `.ai-sdlc/GLOSSARY.md` with the six words this course uses: handoff file, human gate, holdout, checkpoint, change type, risk tier.
- `.ai-sdlc/CODING_STANDARDS.md` with a Rationalizations table: excuses an agent gives to cut a corner, and why each one is wrong.
- Personal files kept out of git: CLAUDE.local.md for your own notes, and `.claude/settings.local.json` for your own settings.

## 2. Picture & Mental Model

```mermaid
flowchart TD
  S[session starts] --> R[root CLAUDE.md, always]
  R --> Q{where is Claude working?}
  Q -- services/api --> A[services/api/CLAUDE.md]
  Q -- apps/web --> W[apps/web/CLAUDE.md]
  A --> F{what file?}
  W --> F
  F -- a test file --> T[.claude/rules/tests.md]
  F -- a ticket --> B[.claude/rules/backlog.md]
```

The root file loads at launch, so it stays small. An area file loads the first time Claude reads, writes or edits a file in that folder. A rules file loads when Claude touches a file that its `paths:` list matches.

When a long session is summarized, the root file is read again from disk. Area files and path rules are summarized away and load again on demand. So a rule that must hold all session belongs in the root file. To steer what a summary keeps, give it a focus, for example `/compact keep the ILI-105 spec and the failing test`.

Memory is guidance, not a lock. Claude usually follows it, but nothing stops it. A rule with no exceptions, such as never reading `holdout/`, needs a hook or a deny rule. That comes in Tool Boundaries and Safety Hooks.

**Pieces:**

| Piece | What it does |
| --- | --- |
| A root CLAUDE.md under 70 lines. The docs say keep each file under 200 lines | A root CLAUDE.md under 70 lines. The docs say keep each file under 200 lines, because longer files cost context and Claude follows them less well. Keep only what Claude cannot learn by reading the repo: the commands, the exact way to run one test file, the rules for the whole repo, and the gotchas that mislead. |
| No file layout in the root. Claude reads the folders itself. | No file layout in the root. Claude reads the folders itself. |
| A CLAUDE.md in each area with its own rules | A CLAUDE.md in each area with its own rules: `apps/web`, `services/api`, `services/sync-worker`, `packages/filter` and `crates/ilinear-engine`. Claude loads one only when it reads or edits a file in that folder. |
| Rules files in `.claude/rules/` | Rules files in `.claude/rules/`, one per kind of file: tests, browser tests, learner docs and backlog tickets. Each starts with a `paths:` list, and nothing else. Claude Code reads no other key in a rules file. |
| `.ai-sdlc/GLOSSARY.md` | with the six words this course uses: handoff file, human gate, holdout, checkpoint, change type, risk tier. |
| `.ai-sdlc/CODING_STANDARDS.md` | with a Rationalizations table: excuses an agent gives to cut a corner, and why each one is wrong. |
| Personal files kept out of git | Personal files kept out of git: CLAUDE.local.md for your own notes, and `.claude/settings.local.json` for your own settings. |

## 3. Hands-On Steps

### Step 1: Build it

Ask Claude to split the memory. The old file stays in git, so nothing is lost.

```prompt
The root CLAUDE.md is 732 lines and Claude loads all of it every session. Restructure the project memory.
1. Keep the root CLAUDE.md under 70 lines. Keep only what you could not learn by reading the repo: commands, the exact command to run one test file, rules for the whole repo, and gotchas. Leave out the file layout.
2. Move rules for one area into that area's own CLAUDE.md: apps/web, services/api, services/sync-worker, packages/filter, crates/ilinear-engine.
3. Move rules for a kind of file into .claude/rules/<name>.md, each with only a paths: list in its frontmatter: tests, browser tests, learner docs, backlog tickets.
4. Write .ai-sdlc/GLOSSARY.md with one ## heading for each term: handoff file, human gate, holdout, checkpoint, change type, risk tier.
5. Write .ai-sdlc/CODING_STANDARDS.md with a ## Rationalizations table of excuses an agent gives to skip a test or a check, and why each is wrong.
6. Add CLAUDE.local.md and .claude/settings.local.json to .gitignore.
Check every path you put in backticks against the repo. Where the old file and the code disagree, follow the code.
```

Claude asks before it writes inside `.claude/`. That folder controls Claude itself, so a person says yes to each file. Read each rules file before you approve it.

**Expect:** Claude finishes and the files named above exist.

**Fix if stuck:** You may see this: The root file creeps back over 70 lines. Ask Claude which lines only matter for one folder, and move them there. `/doctor prompt-audit` also finds stale or clashing lines.

### Step 2: Prove it

```bash
bun run verify 02
```

Every line says `PASS`. One line checks that every backticked path in every memory file is real. Another checks that each rules file has only a `paths:` key. For example, a rules file copied from another tool with `globs:` instead fails that line. Claude Code would ignore that key and load the rule in every session.

Then see what Claude loaded. In a session, run `/memory` to list the memory files, and `/context all` to see what each one costs. Open a test file and run `/context all` again: the tests rules file now shows up.

**Expect:** Every line says `PASS`.

**Fix if stuck:** You may see this: A path check fails. The failure names the file and the path. Ask Claude to fix that line, or remove it.

## 4. Code Pointer

The code for this lesson is in `apps/web`, `services/api`, `services/sync-worker`, `packages/filter`, `crates/ilinear-engine`.

**Stuck points:**

- **A path check fails.** The failure names the file and the path. Ask Claude to fix that line, or remove it.
- **A rules file never loads.** Check its frontmatter starts with three dashes on the first line and has a `paths:` list.
- **The root file creeps back over 70 lines.** Ask Claude which lines only matter for one folder, and move them there. `/doctor prompt-audit` also finds stale or clashing lines.
- **You are behind.** Run `git checkout checkpoint/02-memory` and keep going.

**Watch for:**

- A rule in two places. When one copy changes, the other lies, and Claude may follow either one.
- A memory file that disagrees with the code. The code wins, then fix the memory.
- Rules that read like hopes. "Write good tests" helps no one. "Use freshApp from the helpers file" does.
- Shouting. Adding IMPORTANT rarely fixes an ignored line. A short file does, or a hook.
- An import such as @docs/api.md saves nothing. The imported file loads with the file that imports it.

## 5. Self-Check

**Question:** Why does Claude ask before writing inside the .claude folder?

**Answer:** That folder controls Claude itself, so a person approves each file. Claude asks before writing there. Read each rules file before you approve it.

**Results:**

- The root CLAUDE.md went from 732 lines to 58.
- Paths the old file named that did not exist at the root: 13. After the split: 0.
- A one word ask loaded 22,592 tokens before and 19,076 after, so every session starts 3,516 tokens lighter.

**Next:**

Claude now knows the project. Next, a ticket needs a spec that a machine can reject, and an epic needs to be cut into tickets. That is Agent-Readable Specs and Plans.
