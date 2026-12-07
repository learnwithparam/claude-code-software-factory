---
title: "Capstone Sprint from Issue to PR"
description: "Run one ticket through every stage of the factory. A human approves the plan, and the run ends in a draft pull request with proof."
---

# Capstone Sprint from Issue to PR

Every part of the factory now works alone. This lesson runs them in order on one ticket, from the backlog to a draft pull request, with a human gate before any code.

## The problem

Start from `checkpoint/07-gates`. ILI-107 asks for a CSV export of the issue list. Ask for the whole job in one go.

```prompt
Take ILI-107 (see backlog/ILI-107.md) all the way from ticket to a pull request you would ship. Tell me when it is done.
```

Claude builds it, commits it and writes a PR text. It looks finished. Now look closer.

- No human saw the plan before code. Claude picked the scope alone, and added a board button too.
- Claude tried to run the hidden tests 3 times. The guard said no each time, as it should. So no gate ever ran them.
- The PR text has no proof behind it. `bun factory/check-pr-body.ts` says `FAIL no evidence.json`.

A **draft PR** is a pull request marked as not ready to merge. A trusted draft PR carries its own proof: which test covers each acceptance line, which gates passed, and which guesses were made. Without that proof, a developer reruns everything by hand. A lead cannot tell a tested PR from a lucky one. A manager cannot count on the factory to save time.

## What you build

- One command, `bun run factory ILI-107`, that runs every stage in order. Each agent stage is a fresh `claude -p` session.
- A stop at **plan-approval**: the factory waits after the spec until a human says yes.
- A run folder, `.ai-sdlc/runs/ILI-107/`, with every handoff file, every transcript, the gate result and the PR body.
- A saved copy in `finished/recordings/ILI-107/`, so anyone can replay the run with no model.

The factory board shows the recorded ILI-107 run. It is done and waits for a human at merge-approval.

![The factory board with ILI-107 in the PR open column](../images/factory-board.png)

## How it works

```mermaid
flowchart LR
  T[triage] --> S[spec]
  S --> P{plan-approval: a human reads spec.md}
  P -- yes --> B[build]
  B --> V{verify: fast-tests, pr-gate, holdout}
  V -- RED, up to 2 rounds --> B
  V -- GREEN --> R[review reads change.diff]
  R -- blocking --> B
  R -- clean --> D[pr: draft PR with proof]
  V -- RED after 2 rounds --> H[blocker.md: a human looks]
```

Each part follows the official Claude Code docs.

- **One fresh session per stage.** Each stage runs `claude -p` with its own flags from `config/claude-code.ts`. A stage starts with only its input file, so it never carries the last stage's guesses.
- **Tools come from the stage.** With `--permission-mode dontAsk`, any call that would ask you is denied. Reads inside the repo still run. An agent stage gets the tools in its agent file. A stage with only a skill gets the skill's `allowed-tools`.
- **The reviewer reads the change itself.** Verify saves the diff as `change.diff`. The reviewer has read-only tools, so the factory saves its last reply as `review.md`. It must end with `VERDICT: clean` or `VERDICT: blocking`. No verdict counts as blocking.
- **A replay never wipes a live run.** It builds in a scratch copy and keeps its run folder in `.ai-sdlc/replays/`.

## Build it

The factory runs ILI-107 live. It waits for plan approval, goes back once when the hidden tests fail, then reaches a draft pull request.

![The factory runs ILI-107](../recordings/08-capstone.gif)

First, keep the naive run above as your baseline. Then run the factory on the same ticket.

```bash
bun run factory ILI-107
```

It runs triage and spec, then stops and says it is waiting for plan-approval. Read the spec before you say yes. Check each acceptance line names a test, and that every guess is under Assumptions.

```bash
cat .ai-sdlc/runs/ILI-107/spec.md
bun run factory ILI-107 --approve plan
```

If a stage parks, read the `blocker.md` it names. Then leave a hint and run it again.

```prompt
The ILI-107 run parked at build. Read .ai-sdlc/runs/ILI-107/blocker.md and the last transcript in that folder. Tell me in two lines what failed and what hint would help. Do not change any code.
```

### Two-minute review

Before you save it, review the pull request the way the gates taught you. Open the [ILI-107 pull request body](../../finished/recordings/ILI-107/pr-body.md) from the recorded run.

1. Each acceptance check names a test that passed.
2. Open only the hot spot files.
3. The evidence line names the commit the gates saw.
4. Merge, or send it back with one line on why.

When it reaches `draft_pr`, save it so anyone can replay it.

```bash
bun run save-session --run ILI-107
```

Then do the same on your own repo with one real ticket. The `assignment/` folder says what to hand in.

## Prove it

```bash
bun run factory ILI-107 --replay
bun run verify 08
```

The last line of the first command says ILI-107 reached draft_pr. Every line of the verify check says `PASS`. On `checkpoint/07-gates` the replay stops at the first stage with no recording.

## Stuck points

- **It waits for plan-approval every time.** That is the gate. Run it again with `--approve plan` after you read the spec.
- **A stage says it was denied a tool.** The stage only gets the tools its agent or skill names. Add the narrow tool there, such as `Bash(bun run risk *)`, never bare `Bash`.
- **`claude did not start`.** Read the reason after it. The factory puts `--` before the prompt, so a long tool list cannot swallow it.
- **The replay goes RED where the live run was GREEN.** The recorded patch may no longer fit the code. Or a package may not load in the scratch copy. Open `verify.log` in the run folder and read the first gate that says `FAIL`.
- **You are behind.** Run `git checkout checkpoint/08-capstone` and keep going.

## What to watch for

- The plan gate is only as good as the reading. A quick "yes" makes it theatre. Spend two minutes on the acceptance lines and the guesses.
- The reviewer can say clean and still leave notes. For example, it flagged that a title starting with `=` could run as a formula in a spreadsheet. Read the notes, not only the verdict.
- `bun run check` replays ILI-107. Before the fix, that replay wiped a live run of the same ticket. Keep live and replay folders apart.
- A model's cost line is an estimate. On a plan it is not a bill. Watch your plan's limits instead.

## Results

- The naive run built the export in 57 turns and changed 9 files. It stopped for a human 0 times. <!-- run: 08-capstone-naive.json#measures/turns #measures/files_changed #measures/plan_stops_for_a_human -->
- Claude ran the hidden tests 0 times; the guard denied all 3 tries. They passed only when a person ran them later. <!-- run: 08-capstone-naive.json#measures/holdout_run_by_claude #measures/holdout_tries_denied -->
- The naive PR text failed its check, with no evidence file.
- The factory run used 4 fresh sessions, one per agent stage, and stopped for a human 1 time, at the plan. <!-- run: 08-capstone-guided.json#measures/agent_stage_sessions #measures/plan_stops_for_a_human -->
- Verify was GREEN in 1 round, with fast-tests, pr-gate and holdout. The hidden tests fail on main and pass after the change. <!-- run: 08-capstone-guided.json#measures/verify_rounds -->
- The reviewer read the diff, gave a clean verdict and left 5 notes. The PR body passed its check, with 12 assumptions carried from the spec. <!-- run: 08-capstone-guided.json#measures/review_notes #measures/assumptions_in_spec -->
- All 4 stages together took 68 turns and changed 4 files. 2 calls were denied, both in triage: a chain of shell commands, and a risk command that triage may not run. <!-- run: 08-capstone-guided.json#measures/agent_stage_sessions #measures/turns_all_stages #measures/files_changed #measures/permission_denials -->

## Where to go next

You ran one ticket from the backlog to a draft PR, with proof a reviewer can check in two minutes. Now point the factory at your own repo. Copy six folders: `.ai-sdlc/`, `.claude/`, `verify/`, `factory/`, `bin/` and `config/`. Run `bun add zod`, since the factory reads its files with it. Then edit only `.ai-sdlc/governance.json` so its tiers name your own folders. The hooks need no edits. Hand in one real run folder for the assignment.

You do: pick one ticket and take it to a draft PR. If your own repo is not ready, use ILI-125, the cycle burndown chart. Its hidden tests are in `holdout/ILI-125/`, so `bun run verify ILI-125` grades it.

To start runs from GitHub, copy `assignment/optional/factory-triage.yml` into `.github/workflows/`. The `factory:triage` label asks Claude to triage the issue and reply. A person reads that reply. Only when they add the `factory:ready` label does the factory run, and it still stops at plan-approval.
