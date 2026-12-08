# Claude Code Software Factory

## Objective

Build a software factory with Claude Code. It takes a ticket and turns it into a checked pull request. You decide at each human gate.

## Outcome

You leave with a factory that runs in this repo. One command takes a ticket through triage, spec, build, verify, review and a draft pull request. A script checks each build, and a human in the loop approves the plan and the merge.

## Transformation

Today you prompt Claude one task at a time, and you check the work by eye. After this course, the steps live in files. A spec can be rejected by a script. Gates decide when work is done. A Stop hook keeps Claude working while the fast tests fail.

## Goal

Ship one real ticket from the backlog to a draft pull request, with the gate results as proof.

The example app is iLinear, a small issue tracker. It ships with real faults, such as a leaked secret and a webhook sent twice. For example, ticket ILI-102 is a webhook that two workers both send.

![The iLinear board at 1440 wide, signed in as Alice](docs/images/board-1440.png)

> **Shows:** the board on a wide screen, with issues in their state columns.

The factory runs each ticket through these stages. The stage list comes from `.ai-sdlc/workflows.json`.

```mermaid
flowchart LR
  ticket[Ticket in backlog] --> triage
  triage --> spec
  spec --> plan{Human gate: plan-approval}
  plan -->|yes| build
  build --> verify
  verify -->|red, up to 2 rounds| build
  verify -->|green| review
  review -->|changes, up to 2 rounds| build
  review -->|clean| pr[Draft pull request]
  pr --> merge{Human gate: merge-approval}
```

## Lessons

Each lesson ends at a git tag. Check out the tag to jump to its finished state. Run the verify command to check your own work.

| Lesson | Checkpoint tag | After it you can | Check it |
| --- | --- | --- | --- |
| [Setup: get your machine ready](docs/learner/00-setup.md) | `checkpoint/00-start` | Install the tools, sign in to Claude Code, and see every check pass | `bun run verify 00` |
| [Factory Blueprint](docs/learner/01-blueprint.md) | `checkpoint/01-blueprint` | Put the factory in two files, so every stage hands a real file to the next one | `bun run verify 01` |
| [Project Memory with CLAUDE.md](docs/learner/02-memory.md) | `checkpoint/02-memory` | Split one long memory file into short files, so Claude loads only the rules that fit the task | `bun run verify 02` |
| [Agent-Readable Specs and Plans](docs/learner/03-specs.md) | `checkpoint/03-specs` | Give the factory a spec a machine can reject, and cut an epic into tickets that each ship alone | `bun run verify 03` |
| [Custom Skills and Slash Commands](docs/learner/04-skills.md) | `checkpoint/04-skills` | Pack the steps the factory repeats into skills, each with a short list of tools it may use | `bun run verify 04` |
| [Tool Boundaries and Safety Hooks](docs/learner/05-boundaries.md) | `checkpoint/05-boundaries` | Stop the moves an agent must never make, log each one, and refuse a secret before it reaches git | `bun run verify 05` |
| [Parallel Sub-Agents with Worktrees](docs/learner/06-subagents.md) | `checkpoint/06-subagents` | Split one epic across a planner, builders that run at once in their own worktrees, and a reviewer that only reads | `bun run verify 06` |
| [Deterministic Verification Gates](docs/learner/07-gates.md) | `checkpoint/07-gates` | Let code decide when a ticket is done, with a verify script per change type, a lock on old tests and a Stop gate | `bun run verify 07` |
| [Capstone Sprint from Issue to PR](docs/learner/08-capstone.md) | `checkpoint/08-capstone` | Run one ticket through every stage, with a human plan approval, to a draft pull request with proof | `bun run verify 08` |

To see one ticket go from issue to pull request before you start, read [the walkthrough](docs/walkthrough.md).

## Start here

```bash
bun install
bun run doctor
bun run check
```

The doctor tells you what is missing. You need Claude Code signed in to your Claude plan.

## What the app looks like

These pictures come from the real app. `bun run shots` takes them again.

The board on a phone, 375 wide:

![The iLinear board at 375 wide](docs/images/board-375.png)

> **Shows:** the same board on a phone screen.

One issue with its comments:

![Issue ACME-3 with two comments](docs/images/issue-with-comments.png)

> **Shows:** one issue page with its comments.

### The faults you will fix

ILI-101: the board asks the api for the workspace, and the reply holds the webhook signing secret.

![The GET /api/workspaces reply with signingSecret marked](docs/images/fault-ili-101-secret.png)

> **Shows:** the api reply that leaks a signing secret to the browser.

ILI-106: Gina is a guest, yet she can change the priority of an issue, and it saves.

![Gina, a guest, sees Saved. after she changes a priority](docs/images/fault-ili-106-guest-edit.png)

> **Shows:** a guest who can still change an issue.

ILI-121: Alice is in Acme, yet search shows her issues from Globex.

![The GET /api/search reply with Globex issues marked](docs/images/fault-ili-121-search.png)

> **Shows:** search results that include another workspace.
