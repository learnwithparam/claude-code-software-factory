---
paths:
  - "docs/learner/**"
---

# Learner docs

- Write plain English at grade 6. Keep sentences under 25 words. `scripts/plain-english.ts` checks it.
- No em or en dashes. No dates in prose.
- Each lesson page has frontmatter with a title and a description.
- Each lesson page has the nine `##` headings from `scripts/lessons.ts`, in order, and no others.
  `docs/learner/00-setup.md` is the only page exempt.
- "## Build it" needs a prompt fence. "## How it works" needs a mermaid block.
- Commands go in bash fences. Words for Claude go in prompt fences.
- The learner never writes code. Outside prompt fences, never tell them to write or edit code.
  `scripts/text-audit.ts` checks it.
- Never say "step 3" or "lab one". Lessons get reordered.
- Every number under "## Results" comes from a file in `docs/runs/`, or is TBD-dry-run.
- Show a real case with "For example".
- After a change, run `bun run syllabus`. Never edit `syllabus.json` by hand.
