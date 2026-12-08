---
paths:
  - "docs/learner/**"
---

# Learner docs

- Write plain English at grade 6. Keep sentences to 25 words or fewer and paragraphs to 5 sentences.
  `scripts/plain-english.ts` and `scripts/learner-clarity.mjs` check it.
- No em or en dashes, no semicolons. No dates in prose.
- Each page has frontmatter with a title and a description.
- Each page in `docs/learner/` has the five `##` parts, in order, and no others:
  "1. Hook & Goal", "2. Picture & Mental Model", "3. Hands-On Steps", "4. Code Pointer", "5. Self-Check".
- Part 1 has "**The problem:**" and "**Your goal:**". A lesson page puts its numbers under "### What we measured".
- Part 2 has a mermaid block and a table. Every picture has a "> **Shows:**" line under it.
- Part 3 has only "### Step N: ..." headings, each with "**Expect:**" and "**Fix if stuck:**", and a prompt fence.
- Part 4 names a backticked file. Part 5 has "**Question:**" and "**Answer:**".
- Commands go in bash fences. Words for Claude go in prompt fences.
- The learner never writes code. Outside prompt fences, never tell them to write or edit code.
  `scripts/text-audit.ts` checks it.
- Never say "lab one" or "the next lesson". Lessons get reordered. "Step N" inside a page is fine.
- Every number under "### What we measured" carries a `<!-- run: -->` comment naming a file in `docs/runs/`.
- Show a real case with "For example".
- After a change, run `bun run syllabus`. Never edit `syllabus.json` by hand.
