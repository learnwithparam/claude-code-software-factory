---
title: "Project Memory with CLAUDE.md"
description: "Split one long memory file into short files. Claude then loads only the rules that fit the task."
---

# Project Memory with CLAUDE.md

## 1. Hook & Goal

**Where you are:** The factory now lives in two files: its stages, and the risk of each folder. Next, Claude needs the right rules for each part of the app.

**The problem:** Claude Code reads CLAUDE.md at the start of every session. A long one costs every session, and stale paths send Claude to look in places that are gone.

**Your goal:** A short, true root file, with the rest split by area, so each task loads only what it needs.

At `checkpoint/01-blueprint` the repo ships a root CLAUDE.md that grew the way real ones do. Every team added a section and no one took one out. Open it and count.

```bash
wc -l CLAUDE.md
```

It is 732 lines long. Now ask Claude for almost nothing, with no tools and no files to read.

```prompt
Reply with the single word OK.
```

Claude still loads the whole file first. Every session pays for it, even a session about one css line. Worse, the file names paths that are gone. For example, it points to `src/routes/` at the root, which does not exist.

**Project memory** is what Claude reads before your first word: CLAUDE.md files and rules files. A long memory costs a developer slower, pricier sessions. It costs a lead rules that no one can check.

### What we measured

- The root CLAUDE.md went from 732 lines to 58. <!-- run: 02-memory-load.json#measures/root_lines_before #measures/root_lines_after -->
- Paths the old file named that did not exist at the root: 13. After the split: 0. <!-- run: 02-memory-load.json#measures/stale_paths_before #measures/stale_paths_after -->
- The same api change loaded 1 memory file of 733 lines before the split, and 3 files of 133 lines after it. <!-- run: 02-memory-load.json#load_pair/at01/files #load_pair/at01/lines #load_pair/at02/files #load_pair/at02/lines -->
- A one word ask loaded 22,592 tokens before and 19,076 after, so every session starts 3,516 tokens lighter. <!-- run: 02-memory-load.json#measures/tokens_before #measures/tokens_after #measures/tokens_saved -->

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

> **Shows:** the root file loads every time, and the rest load only when Claude works near them.

| File | When it loads | What goes in it |
| --- | --- | --- |
| Root `CLAUDE.md` | At launch, every session | Commands, how to run one test file, repo rules, gotchas |
| An area `CLAUDE.md`, such as `services/api/CLAUDE.md` | The first time Claude touches that folder | Rules for that area only |
| `.claude/rules/<name>.md` | When Claude touches a file its `paths:` list matches | Rules for one kind of file |
| `.ai-sdlc/GLOSSARY.md` | When Claude reads it | Course words and app words |
| `.ai-sdlc/CODING_STANDARDS.md` | When Claude reads it | Excuses an agent gives, and why each is wrong |

Each rules file starts with a `paths:` list, and nothing else. Claude Code reads no other key in a rules file. Keep each memory file under 200 lines, because longer files cost context and get followed less well.

When a long session is summarized, the root file is read again from disk. Area files and path rules load again on demand. So a rule that must hold all session belongs in the root file. A Compact instructions section in the root file steers what every summary keeps.

Memory is guidance, not a lock. A rule with no exceptions, such as never reading `holdout/`, needs a hook or a deny rule. That comes in Tool Boundaries and Safety Hooks.

The rules file for browser tests says to check the board at 1440 and 375 wide. This is the board at 375 wide.

![The iLinear board at 375 wide](../images/board-375.png)

> **Shows:** the board on a narrow phone screen.

## 3. Hands-On Steps

### Step 1: Split the memory

Claude answers a repo question from its memory files, without opening a file.

![Claude answers from memory](../recordings/02-memory.gif)

> **Shows:** Claude answers from memory, with no file opened.

The old file stays in git, so nothing is lost.

```prompt
The root CLAUDE.md is 732 lines and Claude loads all of it every session. Restructure the project memory.
1. Keep the root CLAUDE.md under 70 lines. Keep only what you could not learn by reading the repo: commands, the exact command to run one test file, rules for the whole repo, and gotchas. Leave out the file layout.
2. Move rules for one area into that area's own CLAUDE.md: apps/web, services/api, services/sync-worker, packages/filter, crates/ilinear-engine.
3. Move rules for a kind of file into .claude/rules/<name>.md, each with only a paths: list in its frontmatter: tests, browser tests, learner docs, backlog tickets.
4. Write .ai-sdlc/GLOSSARY.md with one ## heading for each term: handoff file, human gate, holdout, checkpoint, change type, risk tier, workspace, issue, issue state, cycle, webhook, outbox. Say where each app word lives in the code.
5. Write .ai-sdlc/CODING_STANDARDS.md with a ## Rationalizations table of excuses an agent gives to skip a test or a check, and why each is wrong.
6. Add CLAUDE.local.md and .claude/settings.local.json to .gitignore.
7. Add a ## Compact instructions section to the root CLAUDE.md: when the chat is compacted, keep the spec path, the failing output and the decisions made.
Check every path you put in backticks against the repo. Where the old file and the code disagree, follow the code.
```

Claude asks before it writes inside `.claude/`. That folder controls Claude itself, so read each rules file before you approve it.

**Expect:** a root CLAUDE.md under 70 lines, five area files and four rules files.

**Fix if stuck:** The root file creeps back over 70 lines. Ask Claude which lines only matter for one folder, and move them there.

### Step 2: Prove the memory is true

Your copy of the repo does not have this lesson's check rules yet, or the recorded runs they read. Copy them from main first. This changes none of your own files.

```bash
git checkout main -- checks finished docs/recordings.lock
bun run verify 02
```

One line checks that every backticked path in every memory file is real. Another checks that each rules file has only a `paths:` key. For example, a rules file copied from another tool with `globs:` instead fails that line. Claude Code would ignore that key and load the rule in every session.

**Expect:** every line says `PASS`.

**Fix if stuck:** A path check fails. The failure names the file and the path. Ask Claude to fix that line, or remove it.

### Step 3: Count what loads

The repo logs each memory file as it loads. `.claude/hooks/instructions-log.ts` runs on the `InstructionsLoaded` hook event and adds one line per file to `.ai-sdlc/runs/instructions.jsonl`. Ask for the same api change at both checkpoints, then compare the two logs.

```prompt
Return a 400 when an issue title is longer than 200 characters in services/api/src/routes/issues.ts
```

**Expect:** at 01 one file loads, the long root. At 02 three load: the short root, `services/api/CLAUDE.md` and the tests rules file. Our two runs are saved in `finished/recordings/memory/`.

**Fix if stuck:** A rules file never loads. Check its frontmatter starts with three dashes on the first line and has a `paths:` list.

### Step 4: See it in a session

In a session, run `/memory` to list the memory files, and `/context all` to see what each one costs. Open a test file and run `/context all` again.

**Expect:** the tests rules file shows up only after you open a test file.

**Fix if stuck:** You are behind. Run `git checkout checkpoint/02-memory` and keep going.

## 4. Code Pointer

- `CLAUDE.md` at the root is the file every session pays for.
- `.claude/rules/tests.md` shows a rules file with only a `paths:` list.

Watch for these:

- A rule in two places. When one copy changes, the other lies, and Claude may follow either one.
- A memory file that disagrees with the code. The code wins, then fix the memory.
- Rules that read like hopes. "Write good tests" helps no one. "Use freshApp from the helpers file" does.
- An import such as @docs/api.md saves nothing. The imported file loads with the file that imports it.

## 5. Self-Check

**Question:** Where does a rule go if it must hold for the whole session, even after a summary?

**Answer:** In the root CLAUDE.md. It is read again from disk after a summary, while area files load only on demand.

**Next:** [Agent-Readable Specs and Plans](./03-specs.md)
