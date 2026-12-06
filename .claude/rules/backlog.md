---
paths:
  - "backlog/**"
---

# Backlog tickets

- One ticket per file, named for its id, like `backlog/ILI-101.md`.
- Frontmatter starts with id, then title, type, area, lesson and holdout.
- Type is one of security, bug, feature, dependency, port or epic.
- Lesson must name a lesson in `scripts/syllabus.ts`.
- The body lists acceptance lines as `- AC-1: ...`. `tests/repo.test.ts` checks the shape.
- Do not edit a ticket to make it easier. Do not close a ticket in the file. The board tracks state.
- Each fault in the app belongs to a ticket. Fix it only when your ticket asks.
- After a change, run `bun run syllabus`.
