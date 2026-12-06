---
title: "Project Memory with CLAUDE.md"
description: "Split one long memory file into short files, so Claude loads only the rules that fit the task."
---

# Project Memory with CLAUDE.md

Claude Code reads CLAUDE.md at the start of every session. That file is the project's memory. This lesson makes the memory short, true and split by area, so each task loads only what it needs.

## The problem

At `checkpoint/01-blueprint` the repo ships a root CLAUDE.md that grew the way real ones do. Every team added a section and no one took one out. Open it and count.

```bash
wc -l CLAUDE.md
```

It is 732 lines long. Now ask Claude for almost nothing, with no tools and no files to read.

```prompt
Reply with the single word OK.
```

Claude still loads the whole file first. Every session pays for it, even a session about one css line. Worse, the file names paths that are gone. For example, it points to `src/routes/` at the root, which does not exist. Claude trusts the file, looks there, and wastes turns.

**Project memory** is what Claude reads before your first word: CLAUDE.md files and rules files. A long memory costs a developer slower, pricier sessions. It costs a lead rules that no one can check. It costs a manager a bill that grows with every section.

## What you build

- A root CLAUDE.md under 70 lines: what the repo is, where things are, the commands, the rules for the whole repo.
- A CLAUDE.md in each area with its own rules: `apps/web`, `services/api`, `services/sync-worker`, `packages/filter` and `crates/ilinear-engine`. Claude loads one only when it works in that folder.
- Rules files in `.claude/rules/`, one per kind of file: tests, browser tests, learner docs and backlog tickets. Each starts with a `paths:` list, so Claude loads it only when it touches a matching file.
- `.ai-sdlc/GLOSSARY.md` with the six words this course uses: handoff file, human gate, holdout, checkpoint, change type, risk tier.
- `.ai-sdlc/CODING_STANDARDS.md` with a Rationalizations table: excuses an agent gives to cut a corner, and why each one is wrong.
- A compact instructions section, so a summarized session keeps the task, the paths and the failing output.

## How it works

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

The root file is always loaded, so it stays small. Area files load when Claude reads a file in that folder. Rules files load when a file matches their `paths:` list. The rest stays on disk until a task needs it.

## Build it

Ask Claude to split the memory. It keeps the old file in git, so nothing is lost.

```prompt
The root CLAUDE.md is 732 lines and Claude loads all of it every session. Restructure the project memory.
1. Keep the root CLAUDE.md under 70 lines: what the repo is, where things are, commands, rules for the whole repo, and a "# Compact instructions" section that says what to keep when the context is summarized.
2. Move rules for one area into that area's own CLAUDE.md: apps/web, services/api, services/sync-worker, packages/filter, crates/ilinear-engine.
3. Move rules for a kind of file into .claude/rules/<name>.md, each with a paths: list in its frontmatter: tests, browser tests, learner docs, backlog tickets.
4. Write .ai-sdlc/GLOSSARY.md with one ## heading for each term: handoff file, human gate, holdout, checkpoint, change type, risk tier.
5. Write .ai-sdlc/CODING_STANDARDS.md with a ## Rationalizations table of excuses an agent gives to skip a test or a check, and why each is wrong.
Check every path you put in backticks against the repo. Where the old file and the code disagree, follow the code.
```

Claude asks before it writes inside `.claude/`. That folder controls Claude itself, so a person says yes to each file. Read each rules file before you approve it.

## Prove it

```bash
bun run verify 02
```

Every line says `PASS`, including the line that checks every backticked path in every memory file is real. Then ask for the single word again and compare what the session loaded.

## Stuck points

- **A path check fails.** The failure names the file and the path. Ask Claude to fix that line, or remove it.
- **A rules file never loads.** Check its frontmatter starts with three dashes and has a `paths:` list.
- **The root file creeps back over 70 lines.** Ask Claude which lines only matter for one folder, and move them there.
- **You are behind.** Run `git checkout checkpoint/02-memory` and keep going.

## What to watch for

- A rule in two places. When one copy changes, the other lies. Keep each rule in one file.
- A memory file that disagrees with the code. The code wins, then fix the memory.
- Rules that read like hopes. "Write good tests" helps no one. "Use freshApp from the helpers file" does.

## Results

- The root CLAUDE.md went from 732 lines to 68.
- Paths the old file named that did not exist at the root: 13. After the split: 0.
- A one word ask loaded 22,592 tokens before and 19,248 after, so every session starts 3,344 tokens lighter.

## Where to go next

Claude now knows the project. Next, a ticket needs a spec that a machine can reject, and an epic needs to be cut into tickets. That is Agent-Readable Specs and Plans.
