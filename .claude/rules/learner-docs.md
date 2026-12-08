---
paths:
  - "docs/learner/**"
---

# Learner docs

- Write plain English at grade 6. Keep sentences under 25 words. `scripts/plain-english.ts` checks it.
- No em or en dashes. No dates in prose.
- Each lesson page has frontmatter with a title and a description.
- Each lesson page has the five `##` headings from `scripts/lessons.ts`, in order, and no others: `## 1. Hook & Goal`, `## 2. Picture & Mental Model`, `## 3. Hands-On Steps`, `## 4. Code Pointer`, `## 5. Self-Check`. `scripts/plain-english.ts` checks each part.
  Part 1 has a problem and a goal. Part 2 has a picture and a table. Each step has Expect and Fix if stuck.
  Part 4 has backticked files. Part 5 has a question and an answer.
  `docs/learner/00-setup.md` is the only page exempt.
- "## 3. Hands-On Steps" needs a prompt fence. "## 2. Picture & Mental Model" needs a mermaid block.
- Commands go in bash fences. Words for Claude go in prompt fences.
- The learner never writes code. Outside prompt fences, never tell them to write or edit code.
  `scripts/text-audit.ts` checks it.
- Never say "step 3" or "lab one". Lessons get reordered.
- Every number under "**Results:**" in part 5 comes from a file in `docs/runs/`, or is TBD-dry-run.
- Show a real case with "For example".
- After a change, run `bun run syllabus`. Never edit `syllabus.json` by hand.
