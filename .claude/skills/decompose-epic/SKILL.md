---
name: decompose-epic
description: Splits an epic ticket into feature tickets that each ship and test alone. It adds as few blocked_by links as it can, so the children can be built in parallel. Use when the factory refuses a ticket because it is an epic, or when a ticket is too big for one pull request.
argument-hint: "<epic id, for example ILI-106>"
allowed-tools:
  - Read
  - Grep
  - Glob
  - Write
  - Bash(cat backlog/*)
  - Bash(bun test ./tests/repo.test.ts)
---

# Split $ARGUMENTS

The epic:

!`cat backlog/$ARGUMENTS.md`

1. Read the epic and the code it touches. Find what already exists, so no child rebuilds it.
2. Write one file per child: `backlog/$ARGUMENTSa.md`, `backlog/$ARGUMENTSb.md` and so on. Each child is small enough for one pull request.
3. Copy the frontmatter shape of the other tickets: id, title, `type: feature`, area, lesson, `holdout: holdout/$ARGUMENTS/` and `parent: $ARGUMENTS`.
4. Start each body with a line such as `Covers $ARGUMENTS AC-1`. Together the children cover every AC of the epic.
5. Give each child its own `- AC-1:` lines, each one testable.
6. Add `blocked_by` only when a child truly cannot start before another is merged. Say why in one line.
7. Never edit the epic itself. Run `bun test ./tests/repo.test.ts` and fix what it names.
