---
title: "Capstone Sprint from Issue to PR"
description: "Run one ticket through every stage of the factory. A human approves the plan, and the run ends in a draft pull request with proof."
---

# Capstone Sprint from Issue to PR

## 1. Hook & Goal

**Where you are:** You have built every piece: the blueprint, memory, specs, skills, hooks, sub-agents and gates. Now one command joins them into one run.

**The problem:** One prompt can build a whole ticket. But no human saw the plan, no gate ran the hidden tests, and the PR text has no proof.

**Your goal:** One command runs every stage in order. A human approves the plan, and the run ends in a draft pull request that carries its own proof.

Start from `checkpoint/07-gates`. ILI-107 asks for a CSV export of the issue list. Ask for the whole job in one go.

```prompt
Take ILI-107 (see backlog/ILI-107.md) all the way from ticket to a pull request you would ship. Tell me when it is done.
```

Claude builds it, commits it and writes a PR text. It looks finished. Now look closer.

- No human saw the plan before code. Claude picked the scope alone, and added a board button too.
- Claude tried to run the hidden tests 3 times. The guard said no each time, as it should. So no gate ever ran them.
- The PR text has no proof behind it. `bun factory/check-pr-body.ts` says `FAIL no evidence.json`.

A **draft PR** is a pull request marked as not ready to merge. A trusted draft PR carries its own proof. It says which test covers each acceptance line, which gates passed, and which guesses were made. Without that proof, a developer reruns everything by hand. A lead cannot tell a tested PR from a lucky one.

### What we measured

- The naive run built the export in 57 turns and changed 9 files. It stopped for a human 0 times. <!-- run: 08-capstone-naive.json#measures/turns #measures/files_changed #measures/plan_stops_for_a_human -->
- Claude ran the hidden tests 0 times. The guard denied all 3 tries. They passed only when a person ran them later. <!-- run: 08-capstone-naive.json#measures/holdout_run_by_claude #measures/holdout_tries_denied -->
- The naive PR text failed its check, with no evidence file.
- The factory run used 4 fresh sessions, one per agent stage, and stopped for a human 1 time, at the plan. <!-- run: 08-capstone-guided.json#measures/agent_stage_sessions #measures/plan_stops_for_a_human -->
- Verify was GREEN in 1 round, with fast-tests, pr-gate and holdout. The hidden tests fail on main and pass after the change. <!-- run: 08-capstone-guided.json#measures/verify_rounds -->
- The reviewer read the diff, gave a clean verdict and left 5 notes. The PR body passed its check, with 12 assumptions carried from the spec. <!-- run: 08-capstone-guided.json#measures/review_notes #measures/assumptions_in_spec -->
- All 4 stages together took 68 turns and changed 4 files. 2 calls were denied, both in triage. <!-- run: 08-capstone-guided.json#measures/agent_stage_sessions #measures/turns_all_stages #measures/files_changed #measures/permission_denials -->

## 2. Picture & Mental Model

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

> **Shows:** every stage in order, with the human gate before any code.

| Piece | What it does | Why you check it |
| --- | --- | --- |
| `bun run factory ILI-107` | Runs every stage in order, each in a fresh `claude -p` session | A stage never carries the last stage's guesses |
| Plan-approval | Waits after the spec until a human says yes | No code is written on a plan nobody read |
| `.ai-sdlc/runs/ILI-107/` | Holds every handoff file, transcript, gate result and the PR body | It is the proof a reviewer reads |
| `finished/recordings/ILI-107/` | A saved copy of the run | Anyone can replay it with no model |

Each part follows the official Claude Code docs.

- **One fresh session per stage.** Each stage runs `claude -p` with its own flags from `config/claude-code.ts`. A stage starts with only its input file.
- **Tools come from the stage.** With `--permission-mode dontAsk`, any call that would ask you is denied. Reads inside the repo still run. An agent stage gets the tools in its agent file.
- **The reviewer reads the change itself.** Verify saves the diff as `change.diff`. The reviewer's last reply must end with `VERDICT: clean` or `VERDICT: blocking`. No verdict counts as blocking.
- **A replay never wipes a live run.** It builds in a scratch copy and keeps its run folder in `.ai-sdlc/replays/`.

The factory board shows the recorded ILI-107 run. It is done and waits for a human at merge-approval.

![The factory board with ILI-107 in the PR open column](../images/factory-board.png)

> **Shows:** the factory board, with ILI-107 waiting for a human at merge.

## 3. Hands-On Steps

### Step 1: Run the factory on the ticket

The factory runs ILI-107 live. It waits for plan approval, then reaches a draft pull request.

![The factory runs ILI-107](../recordings/08-capstone.gif)

> **Shows:** a live factory run on ILI-107, from triage to a draft pull request.

Keep the naive run above as your baseline. Your ask already built and committed the feature, and Claude wrote its own notes into the run folder. Put your branch back to where you started and clear that folder. If a `claude` session is still open, close it.

This checkpoint has an older copy of the factory code. It cannot yet give a stage the tools its skill names. The factory also refuses to build on a branch that is behind `main`. So bring your branch up to `main`. It is the code under test here, not your own work.

```bash
git checkout -f -B lesson-08 checkpoint/07-gates
rm -rf .ai-sdlc/runs/ILI-107
git merge --no-edit main
```

Then run the factory on the same ticket.

```bash
bun run factory ILI-107
```

**Expect:** it runs triage and spec, then says it is waiting for plan-approval.

**Fix if stuck:** `claude did not start`. Read the reason after it. The factory puts `--` before the prompt, so a long tool list cannot swallow it.

### Step 2: Read the plan and approve it

Read the spec before you say yes. Check each acceptance line names a test, and that every guess is under Assumptions.

```bash
cat .ai-sdlc/runs/ILI-107/spec.md
bun run factory ILI-107 --approve plan
```

**Expect:** build, verify, review and pr run, and the last line says ILI-107 reached draft_pr.

**Fix if stuck:** A stage says it was denied a tool. Add the narrow tool to its agent or skill, such as `Bash(bun run risk *)`, never bare `Bash`.

### Step 3: Read a parked stage

If a stage parks, read the `blocker.md` it names. Then leave a hint and run it again.

```prompt
The ILI-107 run parked at build. Read .ai-sdlc/runs/ILI-107/blocker.md and the last transcript in that folder. Tell me in two lines what failed and what hint would help. Do not change any code.
```

**Expect:** two lines: what failed, and a hint.

**Fix if stuck:** It waits for plan-approval every time. That is the gate. Run it again with `--approve plan` after you read the spec.

### Step 4: Do a two-minute review

Review the pull request the way the gates taught you. Open the [ILI-107 pull request body](../../finished/recordings/ILI-107/pr-body.md) from the recorded run.

1. Each acceptance check names a test that passed.
2. Open only the hot spot files.
3. The evidence line names the commit the gates saw.
4. Merge, or send it back with one line on why.

**Expect:** you can say merge or no in two minutes, with one line on why.

**Fix if stuck:** If a row names no test, the answer is no. Send it back and say which line has no test.

### Step 5: Save the run and replay it

When it reaches `draft_pr`, save it so anyone can replay it.

A replay applies the saved change to a copy of your repo. Your repo already holds that change, so replay on a second branch that starts from main. Your own branch and run folder stay as they are.

Your own run is not the run this course quotes. So take the saved run, the check rules and the lock from main before the replay. Your own run files stay as they are.

```bash
bun run save-session --run ILI-107
git checkout -f -B replay-08 main
git checkout main -- checks finished docs/recordings.lock
bun run factory ILI-107 --replay
bun run verify 08
git checkout -f lesson-08
```

**Expect:** the replay's last line says ILI-107 reached draft_pr. Every line of the verify check says `PASS`.

**Fix if stuck:** The replay goes RED where the live run was GREEN. Open `verify.log` in the run folder and read the first gate that says `FAIL`. If you are behind, run `git checkout checkpoint/08-capstone`.

### Step 6: Turn a review note into a check that stays

The ILI-107 review noted that a title starting with `=` runs as a formula in a spreadsheet. That note is now ticket ILI-107r, with its own hidden test. This is the ratchet: each gap a review finds becomes a check the next run must pass.

```bash
bun run verify ILI-107r
bun run factory ILI-107r
bun run factory ILI-107r --approve plan
```

Our live run fixed it in one build round. It is saved in `finished/recordings/ILI-107r/`.

**Expect:** the verify line says `status=FAIL` before the run. The first run stops to wait for plan approval, and the second reaches the draft pull request stage.

**Fix if stuck:** The run stops with "base is stale". Your local `main` is behind. Run `git pull --rebase`, then run the factory again.

### Step 7: Take one ticket of your own

Point the factory at your own repo. Copy six folders: `.ai-sdlc/`, `.claude/`, `verify/`, `factory/`, `bin/` and `config/`. Run `bun add zod`, since the factory reads its files with it. Then edit only `.ai-sdlc/governance.json` so its tiers name your own folders. The hooks need no edits.

If your own repo is not ready, use ILI-125, the cycle burndown chart. Its hidden tests are in `holdout/ILI-125/`, so `bun run verify ILI-125` grades it.

**Expect:** one run folder of your own that reaches `draft_pr`. The `assignment/` folder says what to hand in.

**Fix if stuck:** To start runs from GitHub, copy `assignment/optional/factory-triage.yml` into `.github/workflows/`. Only the `factory:ready` label, added by a person, starts the factory run.

## 4. Code Pointer

- `factory/run.ts` runs the stages in order.
- `config/claude-code.ts` holds each stage's `claude -p` flags.

Watch for these:

- The plan gate is only as good as the reading. A quick "yes" makes it theatre.
- The reviewer can say clean and still leave notes. For example, it flagged that a title starting with `=` could run as a formula in a spreadsheet.
- `bun run check` replays ILI-107. Keep live and replay folders apart.
- A model's cost line is an estimate. On a plan it is not a bill.

## 5. Self-Check

**Question:** The naive run and the factory run both built the export. Why trust only the factory's pull request?

**Answer:** The factory's pull request carries proof. A human read the plan, the gates ran the hidden tests, and each acceptance line names a test that passed.

**Next:** Hand in one real run folder for the assignment.
