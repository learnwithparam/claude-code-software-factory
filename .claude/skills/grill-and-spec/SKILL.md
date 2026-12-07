---
name: grill-and-spec
description: Interviews a person about every choice a ticket leaves open. Then writes a spec that bun run check-spec accepts, where each acceptance line names its test. Use before any feature is built, or when someone asks for a spec, a plan or acceptance criteria for a ticket.
argument-hint: "<ticket id, for example ILI-105>"
allowed-tools:
  - Read
  - Grep
  - Glob
  - Write
  - Bash(cat backlog/*)
  - Bash(bun run check-spec *)
---

# Grill, then spec $ARGUMENTS

The ticket:

!`cat backlog/$ARGUMENTS.md`

## Grill

Read the ticket and the code it touches. Then ask the person about each choice the ticket leaves open. Ask in plain text, one question at a time, each with your suggested answer, and wait for the reply. Never answer a question yourself. Stop when nothing is left that you would have to guess.

In a factory run nobody is there to answer. Then write each question and your suggested answer under `## Assumptions` instead.

## Spec

Write `.ai-sdlc/runs/$ARGUMENTS/spec.md`, under 60 lines. Open with one title line: `# $ARGUMENTS: <the ticket's title>`. Then write these sections:

- `## Acceptance`: each AC from the ticket, word for word, ending with `Test: <path>.test.ts`, or `<path>.spec.ts` for a browser test in `e2e/specs`.
- `## Non-goals`: what this change will not do, so the build does not grow.
- `## Assumptions`: anything still guessed. A wrong guess here becomes a wrong build, so keep each one short and easy to check.
- `## Plan`: at most six steps.

Then run `bun run check-spec .ai-sdlc/runs/$ARGUMENTS/spec.md` and fix every problem it names until it prints `check-spec: ok`.
