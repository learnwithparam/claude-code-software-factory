---
title: "Agent-Readable Specs and Plans"
description: "Give the factory a spec a machine can reject, and cut an epic into tickets that each ship alone."
---

# Agent-Readable Specs and Plans

A spec tells the builder what done means. This lesson makes the spec short and ties each acceptance line to the test that proves it. Then a check rejects a weak spec before any code is written.

## 1. Hook & Goal

**The problem:** Start from `checkpoint/02-memory` and ask for a spec the way most people do.

```prompt
Write a spec for ticket ILI-105 (backlog/ILI-105.md) and save it to .ai-sdlc/runs/ILI-105/spec.md. Do not write any code.
```

Claude writes a long, careful spec. Now read it as the builder would. Which test proves each acceptance line? The spec does not say. It also lists four open questions, then answers all four itself with defaults, so no person ever decided them. For example, it chose that assigning yourself sends a notification. It also adds a web page and browser tests that the ticket never asked for.

A **spec** is the contract between the person who wants a change and the agent that builds it. A vague spec costs a developer a build that passes but misses the point. It costs a product owner choices made without them. It costs a lead review time, because the reviewer must rebuild the contract from the diff.

**Your goal:**

- A spec shape a machine can read: `## Acceptance`, `## Non-goals` and `## Assumptions`. Each acceptance line ends with the test that proves it, such as `Test: services/api/tests/inbox.test.ts`.
- `bun run check-spec`, which names each problem in a spec, for example "AC-2 names no test".
- A factory that runs the spec check right after the spec stage. A weak spec parks the run in Needs you, before the build starts.
- A real ILI-105 spec in `.ai-sdlc/runs/ILI-105/spec.md` that passes the check.
- The ILI-106 epic cut into three tickets: `backlog/ILI-106a.md`, `backlog/ILI-106b.md` and `backlog/ILI-106c.md`.
- `holdout/ILI-105/scenarios.md`, written by the product owner. It says in plain words what the hidden tests prove.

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

Anthropic calls this plan, validate, execute. Claude writes a plan file. A script checks it and names each error. Claude fixes them and runs the script again. Only then does the build start.

Three habits make the spec good.

1. **Interview first.** Ask Claude to question you before it writes. The questions it would answer with a guess go to a person instead.
2. **Spec first, then start fresh.** The build runs in a new session that reads only the spec. Ideas from the chat that never reached the spec are lost, and that is the point: the spec must hold everything.
3. **An epic is never built.** The factory refuses a ticket whose type is epic. A person or Claude cuts it into tickets that each ship and test alone.

**Pieces:**

| Piece | What it does |
| --- | --- |
| A spec shape a machine can read | A spec shape a machine can read: `## Acceptance`, `## Non-goals` and `## Assumptions`. Each acceptance line ends with the test that proves it, such as `Test: services/api/tests/inbox.test.ts`. |
| `bun run check-spec` | which names each problem in a spec, for example "AC-2 names no test". |
| A factory that runs the spec check right after the spec stage. A weak spec parks the run in Needs you | A factory that runs the spec check right after the spec stage. A weak spec parks the run in Needs you, before the build starts. |
| A real ILI-105 spec in `.ai-sdlc/runs/ILI-105/spec.md` that passes the check. | A real ILI-105 spec in `.ai-sdlc/runs/ILI-105/spec.md` that passes the check. |
| The ILI-106 epic cut into three tickets | The ILI-106 epic cut into three tickets: `backlog/ILI-106a.md`, `backlog/ILI-106b.md` and `backlog/ILI-106c.md`. |
| `holdout/ILI-105/scenarios.md` | written by the product owner. It says in plain words what the hidden tests prove. |

## 3. Hands-On Steps

### Step 1: Build it

First, the interview. Open a session in plan mode with Shift+Tab, so Claude reads but changes nothing.

```prompt
Read backlog/ILI-105.md and the api it touches. Before you write any spec, interview me. Ask about every choice the ticket leaves open, one question at a time, with your suggested answer.
```

Answer as the product owner. Keep your answers, then ask Claude to build the spec check.

```prompt
Specs in this repo must be checkable by a machine, so the factory can reject a weak spec before any code is written. Build a spec check.
1. Add factory/spec.ts with checkSpec(spec, acs) that returns a list of problems. A spec needs ## Acceptance, ## Non-goals and ## Assumptions sections. Every AC id the ticket lists must appear on an acceptance line that names its test as 'Test: <path>.test.ts'. Name each problem plainly, for example 'AC-2 names no test'. Reuse testsFromSpec from factory/pr-body.ts and parseTicket from factory/config.ts.
2. Add factory/check-spec.ts as a command: bun run check-spec <spec file> [ticket file]. If no ticket is given, take the id from the run folder name. Print each problem and exit 1, or print 'check-spec: ok' and exit 0.
3. In factory/run.ts, right after the spec stage writes spec.md, run checkSpec against the ticket. If it finds a problem, park the run with that problem.
4. Add fixtures/specs/broken-spec.md: a spec for ILI-105 where AC-2 names no test.
5. Add tests for the check, and a run test where a spec with a missing test parks the run.
```

Now run `/clear` for a fresh session, and ask for the spec with your answers in it.

```prompt
Write the spec for ticket ILI-105 in .ai-sdlc/runs/ILI-105/spec.md, with ## Acceptance, ## Non-goals, ## Assumptions and a short ## Plan. Under Acceptance, copy each AC and end it with 'Test: <path>.test.ts'. The product owner answered: <paste your answers>. Write down anything else you had to guess under Assumptions. Keep it under 60 lines. Then run bun run check-spec on it and fix every problem it names.
```

Last, the epic. Try it first, and watch the factory refuse.

```bash
bun run factory ILI-106
```

```prompt
The factory refuses ILI-106 because it is an epic. Split it into backlog/ILI-106a.md, ILI-106b.md and ILI-106c.md, each small enough to ship and test alone. Copy the frontmatter of the other tickets, with type feature, parent: ILI-106 and holdout: holdout/ILI-106/. Add blocked_by only where a child truly cannot start first. Start each body with a line such as "Covers ILI-106 AC-1". Do not edit ILI-106.md.
```

If you are the product owner, write `holdout/ILI-105/scenarios.md` yourself, in plain words: one heading per AC, with Given, When and Then lines. The builder never sees that folder.

**Expect:** Try it first, and watch the factory refuse.

**Fix if stuck:** You may see this: Claude answers its own questions. Say "ask me, do not choose" and stay in plan mode until the questions stop.

### Step 2: Prove it

```bash
bun run check-spec fixtures/specs/broken-spec.md backlog/ILI-105.md
bun run check-spec .ai-sdlc/runs/ILI-105/spec.md
bun run verify 03
```

The first command fails and prints the line AC-2 names no test. The second prints `check-spec: ok`. Every line of the third says `PASS`.

**Expect:** Every line of the third says `PASS`.

**Fix if stuck:** You may see this: check-spec says an AC has no acceptance line. The heading must be exactly `## Acceptance`. A heading such as "Acceptance criteria" does not count.

## 4. Code Pointer

The code for this lesson is in `holdout/ILI-105/scenarios.md`, `backlog/ILI-106a.md`, `backlog/ILI-106b.md`, `backlog/ILI-106c.md`.

**Stuck points:**

- **check-spec says an AC has no acceptance line.** The heading must be exactly `## Acceptance`. A heading such as "Acceptance criteria" does not count.
- **Claude answers its own questions.** Say "ask me, do not choose" and stay in plan mode until the questions stop.
- **The split check fails.** Each child needs `parent: ILI-106`, the shared holdout line, and a "Covers ILI-106" line. Together the children must cover every epic AC.
- **You are behind.** Run `git checkout checkpoint/03-specs` and keep going.

**Watch for:**

- A spec that grows. A long spec hides the few lines that matter. Push detail into Assumptions, or cut it.
- Assumptions no one reads. A wrong guess here becomes a wrong build. For example, our real run guessed a member id looks like `@mem-123`, but the seeded ids are names such as bob.
- A child ticket blocked for no reason. Claude did not block any ILI-106 child, because the roles already exist. Fewer blocks means more tickets can be built at once.
- A test named but not yet written. That is fine: the build writes it first and watches it fail.

## 5. Self-Check

**Question:** How do I start a session where Claude reads but changes nothing?

**Answer:** Open a session in plan mode with Shift+Tab. Claude reads but changes nothing. If you are the product owner, the holdout scenarios are yours to author.

**Results:**

- The naive spec ran to 206 lines. check-spec found 7 problems, and 0 of its 4 acceptance lines named a test. It decided 4 open questions without a person.
- The guided spec ran to 48 lines, with all 4 acceptance lines naming a test and 0 problems.
- The epic became 3 tickets covering all 3 epic acceptance lines, with 0 of them blocked.

**Next:**

The spec says what to build. Next, pack the steps you repeat, such as triage and writing a failing test first, into skills. That is Custom Skills and Slash Commands.
