# Claude Code Software Factory

Give the factory a ticket. It plans the work, builds it, checks it and opens a draft pull request with proof. You say yes to the plan and yes to the merge. Code decides everything in between.

![The factory board with ILI-107 waiting for a merge approval](docs/images/factory-board.png)

> **Shows:** the factory board. One ticket waits for a human to approve the merge.

## Objective

Build that factory with Claude Code, one piece per lesson, inside a real app with real faults.

## Outcome

You leave with a factory that runs in this repo, and the files to copy it into your own.

- Two files hold the whole flow: the stages, the risk of each folder and who must approve.
- Short CLAUDE.md files give Claude the right rules for each part of the app.
- Skills do the steps every ticket needs, the same way each time.
- Hooks stop the moves an agent must never make, and log each one.
- Sub-agents build tickets at once, and a reviewer reads each change.
- Gates run the hidden tests and decide when a ticket is done.

## Transformation

| Today | After the course |
| --- | --- |
| You prompt Claude one task at a time | One command runs a ticket through six stages |
| The plan lives in the chat and is gone | Each stage writes a file the next stage reads |
| You check the work by eye | Scripts check it, and the result is saved |
| Claude says "done" on its own tests | A gate runs hidden tests that Claude never sees |
| A rule in a text file is a request | A hook refuses the call and writes it down |

## Goal

Ship one real ticket from the backlog to a draft pull request, with the gate results as proof. That run folder is what you hand in.

## Start here

You need Bun, git, Rust and Claude Code signed in. Any Claude login works, a plan or an API key. [Setup](docs/learner/00-setup.md) walks you through it.

```bash
bun install
bun run doctor
```

**Expect:** every line starts with `ok`, and the last line says `doctor: ready`.

Now watch the finished factory run a ticket. A replay reads a saved run, so it makes no model call and costs nothing.

```bash
git checkout checkpoint/08-capstone
bun run factory ILI-107 --replay
```

**Expect:** the last line says ILI-107 reached the draft pull request stage.

Then go back to the start, where you build it yourself.

```bash
git checkout checkpoint/00-start
bun run check
```

**Expect:** every step prints `ok`. If one fails, look it up in [troubleshooting](docs/learner/troubleshooting.md).

## The app you will fix

The example app is iLinear, a small issue tracker. It has an api, a sync worker, a web board and a Rust engine.

![The iLinear board at 1440 wide, signed in as Alice](docs/images/board-1440.png)

> **Shows:** the board on a wide screen, with issues in their state columns.

The app ships with real faults. Each one is a ticket in `backlog/`, with hidden tests in `holdout/` that fail until it is fixed. For example, the api sends a secret to the browser.

![The GET /api/workspaces reply with signingSecret marked](docs/images/fault-ili-101-secret.png)

> **Shows:** ILI-101. The api reply leaks the webhook signing secret to the browser.

![Gina, a guest, sees Saved. after she changes a priority](docs/images/fault-ili-106-guest-edit.png)

> **Shows:** ILI-106. Gina is only a guest, yet her change to a priority saves.

![The GET /api/search reply with Globex issues marked](docs/images/fault-ili-121-search.png)

> **Shows:** ILI-121. Alice works at Acme, yet search shows her issues from Globex.

## How the factory works

Each stage writes one file, and the next stage reads it. The stage list comes from `.ai-sdlc/workflows.json`.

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

> **Shows:** six stages, two loops back to build, and two gates where a human decides.

| Stage | Writes | What it holds |
| --- | --- | --- |
| triage | `triage.json` | the change type, the risk tier and the files it will touch |
| spec | `spec.md` | acceptance lines, each naming the test that proves it |
| build | `build.md` | what changed, and the tests that failed before the fix |
| verify | `evidence.json` | GREEN or RED from the gate scripts and the hidden tests |
| review | `review.md` | a fresh reviewer's notes on the diff |
| pr | `pr-body.md` | the pull request text, with each acceptance line and its proof |

To see real copies of each file from one run, read [one ticket from issue to pull request](docs/walkthrough.md).

## How each lesson works

Every lesson page has the same five parts, so you always know where you are.

1. **Hook & Goal.** You ask Claude the plain way, see what goes wrong, and see the number we measured.
2. **Picture & Mental Model.** One picture of the new piece, and a table of what to check.
3. **Hands-On Steps.** You give Claude the words in each `prompt` box. Each step says what you should see, and what to do if you do not.
4. **Code Pointer.** The one or two files where the new piece lives.
5. **Self-Check.** One question, with the answer right under it.

You never write code yourself. Claude does the building, and you decide.

When a lesson is done, `bun run verify NN` checks your work against that lesson's rules. Behind or stuck? Check out the lesson's tag to jump to its finished state.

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

## Hand in your work

Run one ticket of your own through the factory until it reaches `draft_pr`. [The assignment folder](assignment/template/README.md) says what the run folder must hold. `bun assignment/check.ts <your repo>` names the first piece that is still missing.

## Where things live

| Folder or file | What it is for |
| --- | --- |
| `docs/learner/` | the lesson pages, and [troubleshooting](docs/learner/troubleshooting.md) |
| `docs/walkthrough.md` | one real run, stage by stage |
| `docs/leaders/` | [the risk and merge sheet](docs/leaders/risk-and-merge-policy.md) that leads fill in |
| `backlog/` | the tickets, one file each |
| `.ai-sdlc/` | the factory's own files: stages, risk tiers, the glossary |
| `.claude/` | the skills, hooks, sub-agents and rules you build |
| `factory/` and `bin/factory` | the program that walks the stages |
| `finished/recordings/` | saved real runs, which the replays and the pages read |
| `docs/measures.md`, `docs/coverage.md`, `docs/checkpoint-walk.md` | the proof that each claim on the pages holds, checked by `bun run check` |
