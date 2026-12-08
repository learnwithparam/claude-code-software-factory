---
title: "Agent-Readable Specs and Plans"
description: "Give the factory a spec a machine can reject. Then cut an epic into tickets that each ship alone."
---

# Agent-Readable Specs and Plans

## 1. Hook & Goal

**Where you are:** Claude now loads only the rules that fit the task. Next, each ticket needs a spec that a script can check before any code.

**The problem:** A long spec that names no tests lets the builder guess what done means. Choices get made with no person in the room.

**Your goal:** A short spec where each acceptance line names its test, and a check that rejects a weak spec before any code.

Start from `checkpoint/02-memory` and ask for a spec the way most people do.

```prompt
Write a spec for ticket ILI-105 (backlog/ILI-105.md) and save it to .ai-sdlc/runs/ILI-105/spec.md. Do not write any code.
```

Claude writes a long, careful spec. Now read it as the builder would. Which test proves each acceptance line? The spec does not say.

It also lists four open questions, then answers all four itself, so no person decided them. For example, it chose that assigning yourself sends a notification.

A **spec** is the contract between the person who wants a change and the agent that builds it. A vague spec costs a developer a build that passes but misses the point. It costs a product owner choices made without them.

### What we measured

- The naive spec ran to 206 lines. check-spec found 7 problems, and 0 of its 4 acceptance lines named a test. It decided 4 open questions without a person. <!-- run: 03-specs-naive.json#measures/spec_lines #measures/check_spec_problems #measures/acs_naming_a_test #measures/acs #measures/questions_decided_without_a_human -->
- The guided spec ran to 48 lines, with all 4 acceptance lines naming a test and 0 problems. <!-- run: 03-specs-guided.json#measures/spec_lines #measures/acs_naming_a_test #measures/check_spec_problems -->
- The epic became 3 tickets covering all 3 epic acceptance lines, with 0 of them blocked. <!-- run: 03-epic-split.json#measures/child_tickets #measures/epic_acs_covered #measures/children_blocked -->

## 2. Picture & Mental Model

```mermaid
flowchart LR
  T[ticket] --> I[interview: questions for a person]
  I --> S[spec.md]
  S --> C{check-spec}
  C -- a problem --> N[Needs you, with the problem]
  C -- ok --> B[fresh session builds it]
  E[epic] --> X[split into tickets] --> T
```

> **Shows:** a spec passes the check before a fresh session builds it, and an epic is split first.

| Piece | What it does | Why you check it |
| --- | --- | --- |
| `## Acceptance` | Each line ends with `Test: <path>.test.ts` | The builder knows which test proves it |
| `## Non-goals` | Says what the ticket does not ask for | Stops extra pages no one wanted |
| `## Assumptions` | Lists every guess | A wrong guess here becomes a wrong build |
| `bun run check-spec` | Names each problem, such as "AC-2 names no test" | A weak spec parks the run before the build |
| `holdout/ILI-105/scenarios.md` | The product owner's plain words for the hidden tests | The builder never sees it |

Three habits make the spec good.

- **Interview first.** The questions Claude would answer with a guess go to a person instead.
- **Spec first, then start fresh.** The build runs in a new session that reads only the spec.
- **An epic is never built.** It gets cut into tickets that each ship and test alone.

For example, this is Bob's inbox after the ILI-105 reference patch. Assigning an issue and naming him in a comment each made a notification.

![Bob's GET /api/inbox reply with an assigned and a mentioned notification](../images/after-ili-105-inbox.png)

> **Shows:** two notifications in Bob's inbox, one assigned and one mentioned.

## 3. Hands-On Steps

### Step 1: Let Claude interview you

Open a session in plan mode with Shift+Tab, so Claude reads but changes nothing.

```prompt
Read backlog/ILI-105.md and the api it touches. Before you write any spec, interview me. Ask about every choice the ticket leaves open, one question at a time, with your suggested answer.
```

**Expect:** one question at a time, each with a suggested answer. Keep your answers.

**Fix if stuck:** Claude answers its own questions. Say "ask me, do not choose" and stay in plan mode until the questions stop.

### Step 2: Build the spec check

```prompt
Specs in this repo must be checkable by a machine, so the factory can reject a weak spec before any code is written. Build a spec check.
1. Add factory/spec.ts with checkSpec(spec, acs) that returns a list of problems. A spec needs ## Acceptance, ## Non-goals and ## Assumptions sections. Every AC id the ticket lists must appear on an acceptance line that names its test as 'Test: <path>.test.ts', or '.spec.ts' for a browser test. Name each problem plainly, for example 'AC-2 names no test'. Reuse testsFromSpec from factory/pr-body.ts and parseTicket from factory/config.ts.
2. Add factory/check-spec.ts as a command: bun run check-spec <spec file> [ticket file]. If no ticket is given, take the id from the run folder name. Print each problem and exit 1, or print 'check-spec: ok' and exit 0.
3. In factory/run.ts, right after the spec stage writes spec.md, run checkSpec against the ticket. If it finds a problem, park the run with that problem.
4. Add fixtures/specs/broken-spec.md: a spec for ILI-105 where AC-2 names no test.
5. Add tests for the check, and a run test where a spec with a missing test parks the run.
```

**Expect:** `factory/spec.ts`, `factory/check-spec.ts` and a broken spec fixture.

**Fix if stuck:** check-spec says an AC has no acceptance line. The heading must be exactly `## Acceptance`. "Acceptance criteria" does not count.

### Step 3: Ask for the spec in a fresh session

Claude reads the ILI-105 spec, runs the spec check and tests each claim against the code.

![Claude checks a spec](../recordings/03-specs.gif)

> **Shows:** Claude runs check-spec on the spec and fixes what it names.

Run `/clear` for a fresh session.

```prompt
Write the spec for ticket ILI-105 in .ai-sdlc/runs/ILI-105/spec.md, with ## Acceptance, ## Non-goals, ## Assumptions and a short ## Plan. Under Acceptance, copy each AC and end it with 'Test: <path>.test.ts'. The product owner answered: <paste your answers>. Write down anything else you had to guess under Assumptions. Keep it under 60 lines. Then run bun run check-spec on it and fix every problem it names.
```

**Expect:** a spec under 60 lines, and `check-spec: ok`.

**Fix if stuck:** The spec keeps growing. Push detail into Assumptions, or cut it.

### Step 4: Get a fresh critique

Run `/clear`, then ask for a critique that sees only the spec.

```prompt
Read only .ai-sdlc/runs/ILI-105/spec.md and .ai-sdlc/GLOSSARY.md. List what is vague, what is missing and what you would ask. Do not read code.
```

**Expect:** a short list of vague or missing points. Fix what it finds.

**Fix if stuck:** The critique reads code. Start again with `/clear` and keep "Do not read code" in the prompt.

### Step 5: Approve the plan

The factory stops after the spec and waits for you.

```bash
bun run factory ILI-105
```

Read the spec and its plan. Only then let the build start.

```bash
bun run factory ILI-105 --approve plan
```

**Expect:** the first run ends with `waiting for plan-approval (run again with --approve plan)`.

**Fix if stuck:** The run parked on the spec check. Read the problem it names, fix the spec, and run it again.

### Step 6: Split the epic

Try the epic first, and watch the factory refuse.

```bash
bun run factory ILI-106
```

```prompt
The factory refuses ILI-106 because it is an epic. Split it into backlog/ILI-106a.md, ILI-106b.md and ILI-106c.md, each small enough to ship and test alone. Copy the frontmatter of the other tickets, with type feature, parent: ILI-106 and a holdout line naming the child's own folder, such as holdout: holdout/ILI-106a/. Those folders already hold each child's hidden tests. Add blocked_by only where a child truly cannot start first. Start each body with a line such as "Covers ILI-106 AC-1". Do not edit ILI-106.md.
```

If you are the product owner, write `holdout/ILI-105/scenarios.md` yourself, in plain words. Use one heading per AC, with Given, When and Then lines.

**Expect:** three child tickets that together cover every epic AC.

**Fix if stuck:** The split check fails. Each child needs `parent: ILI-106`, its own holdout line, and a "Covers ILI-106" line.

### Step 7: Prove it

Your copy of the repo does not have this lesson's check rules yet, or the recorded runs they read. Copy them from main first. This changes none of your own files.

```bash
bun run check-spec fixtures/specs/broken-spec.md backlog/ILI-105.md
bun run check-spec .ai-sdlc/runs/ILI-105/spec.md
git checkout main -- checks finished docs/recordings.lock
bun run verify 03
```

**Expect:** the first command fails with AC-2 names no test. The second prints `check-spec: ok`. Every line of the third says `PASS`.

**Fix if stuck:** You are behind. Run `git checkout checkpoint/03-specs` and keep going.

## 4. Code Pointer

- `factory/spec.ts` holds `checkSpec`, which names each problem.
- `factory/run.ts` runs it right after the spec stage.

Watch for these:

- Assumptions no one reads. For example, our real run guessed a member id looks like `@mem-123`, but the seeded ids are names such as bob.
- A child ticket blocked for no reason. Fewer blocks let more tickets build at once.

## 5. Self-Check

**Question:** Why does the build run in a fresh session that reads only the spec?

**Answer:** Ideas from the chat that never reached the spec are lost. So the spec must hold everything the builder needs.

**Next:** [Custom Skills and Slash Commands](./04-skills.md)
