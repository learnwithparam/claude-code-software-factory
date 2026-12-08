---
title: "Factory Blueprint"
description: "Put the factory in two files, so every stage hands a real file to the next one."
---

# Factory Blueprint

## 1. Hook & Goal

**Where you are:** The app runs and every check passes. There is no factory yet, so `bun run factory` stops and names the missing blueprint.

**The problem:** A plan that lives only in the chat ends when the chat ends. The next stage has nothing to read, and no one can approve it.

**Your goal:** Put the factory in two files, so a program can run each stage and a person can check it.

Start Claude Code in the repo, at `checkpoint/00-start`, and give it the plain ask a team would give.

```prompt
Triage and plan ILI-101
```

The answer reads well. Claude finds both leaks, rates the risk, and writes a plan. Then look at the disk.

```bash
git status --short
ls .ai-sdlc/runs/ILI-101
```

Nothing changed, and the run folder is not there. The plan lives only in the chat.

A **handoff file** is the file one stage writes for the next stage to read. Without handoff files, every stage starts from zero. That costs a developer a re-run, a lead a review with no record, and a manager a factory that cannot be audited.

### What we measured

- The plain ask wrote 0 handoff files, in 8 turns. The plan stayed in the chat. <!-- run: 01-naive-triage.json#measures/handoff_files #claude/num_turns -->
- It called the change medium risk in its own words. `bun run risk` on the same files says high, because one of them is the secrets folder. Only the second answer is a record a program can check.
- With the blueprint in place, the factory run moves past the blueprint and names triage as the next gap.

## 2. Picture & Mental Model

```mermaid
flowchart LR
  T[triage] -- triage.json --> S[spec]
  S -- spec.md --> B[build]
  B -- build.md --> V[verify]
  V -- evidence.json --> R[review]
  R -- review.md --> P[pr]
  V -- red --> B
  R -- changes --> B
  S -. plan-approval .-> H((human))
  P -. merge-approval .-> H
```

> **Shows:** each arrow is a file, two loops go back to build, and two gates wait for a person.

| File | What it holds | Why you check it |
| --- | --- | --- |
| `.ai-sdlc/workflows.json` | The six stages, the file each reads and writes, and the human gates | A program walks it, so a gap shows up as a stop |
| `.ai-sdlc/governance.json` | A risk tier per path, approvals per tier, protected paths and import rules | A lead can read the tiers and say yes |

A red verify or a review that asks for changes goes back to build. Each loop has a limit. A run that hits the limit stops in `needs_human` and asks a person.

`bun run factory <ID>` reads these files and walks the stages. When a piece is missing, it stops and names the stage. That message tells you where your factory ends today.

The factory board shows each run by stage. Here the recorded ILI-107 run waits for merge-approval.

![The factory board with ILI-107 in the PR open column](../images/factory-board.png)

> **Shows:** the ILI-107 run waiting for a person to approve the merge.

## 3. Hands-On Steps

### Step 1: Ask for the blueprint

The factory stops where its first skill is missing. The risk command calls the secrets file high.

![The factory stops and the risk command](../recordings/01-blueprint.gif)

> **Shows:** the factory stops at triage, and risk says high for the secrets file.

Leaders on the call own `governance.json`. Read the tiers out loud and change any you disagree with.

```prompt
Set up the factory blueprint for this repo. Read factory/schema.ts and the files in factory/templates first.
1. Write .ai-sdlc/workflows.json: six stages, triage, spec, build, verify, review, pr. Each stage's input is the output of the stage before it. Spec stops for plan-approval and pr stops for merge-approval. A red verify and a review that asks for changes both go back to build, at most 2 rounds, and a run that runs out of rounds ends in needs_human.
2. Write .ai-sdlc/governance.json: risk tiers by path for this repo (secrets, auth, migrations, the sync worker and the Rust crate are high), approvals per tier, protected paths no agent may edit (CI, hooks, settings, governance, gates, holdout, verify), secret paths, and the rule that apps/web and packages may not import from services.
Do not write gates.json yet.
```

**Expect:** `.ai-sdlc/workflows.json` and `.ai-sdlc/governance.json`.

**Fix if stuck:** Claude asks to run a command and stops. Say yes, or run the command yourself and paste the output back.

### Step 2: See the end state

Run the finished factory in a second folder. It replays a saved run, so no model is called.

```bash
git worktree add ../factory-08 checkpoint/08-capstone
cd ../factory-08 && bun install && bun run factory ILI-107 --replay
```

The last line it prints is the end state you build toward:

```text
factory: ILI-107 reached draft_pr (.ai-sdlc/replays/ILI-107)
```

Go back to your own folder for the rest of this lesson.

**Expect:** the replay ends with `reached draft_pr`.

**Fix if stuck:** The worktree command fails. Run `git fetch --tags` first, so the checkpoint tag exists.

### Step 3: Ask where the factory stops now

```prompt
Run bun run factory ILI-101 and bun run risk services/api/src/secrets/index.ts. Tell me what each printed and why.
```

**Expect:** risk prints `high` for the secrets file.

**Fix if stuck:** Risk prints `low` for a secret file. The high tier has no path that matches. Ask Claude to add `services/api/src/secrets/**` to it.

### Step 4: Prove it

Your copy of the repo does not have this lesson's check rules yet, or the recorded runs they read. Copy them from main first. This changes none of your own files.

```bash
git checkout main -- checks finished docs/recordings.lock
bun run verify 01
```

The factory no longer stops at the blueprint. It stops at triage, because the triage skill does not exist yet.

```text
stopped at triage: no .claude/skills/triage/SKILL.md
```

**Expect:** every line says `PASS`.

**Fix if stuck:** The factory still stops at the blueprint. Run `bun run factory ILI-101` and fix the first file it names. If you are behind, run `git checkout checkpoint/01-blueprint`.

### Step 5: Fill in the leaders' sheet

This has two parts. Leaders fill in [the risk and merge sheet](../leaders/risk-and-merge-policy.md): tiers, approvals, the WIP limit and who merges. Engineers then put that sheet into the two files.

**Expect:** every row of the sheet has a tier, an approval count and a person who merges.

**Fix if stuck:** No one can agree on a tier. Start with high for anything that holds secrets or money, and change it later.

## 4. Code Pointer

- `factory/schema.ts` says what each blueprint file must hold.
- `factory/run.ts` walks the stages and stops at the first gap.

Watch for these:

- A stage whose input is not the output of the stage before it. The factory rejects it, and it should.
- A loop with no limit. A stuck build would run all night.
- Two things called workflows. Claude Code can save a script that starts many sub-agents in a `.claude/workflows/` folder. Our `.ai-sdlc/workflows.json` is not that. For example, it works with any tool, because it is a plain map of stages.

## 5. Self-Check

**Question:** Why is `bun run risk` a better answer than Claude saying "medium risk" in the chat?

**Answer:** It is a record a program can check. It reads the tiers in `governance.json`, so it gives the same answer every time.

**Next:** [Project Memory with CLAUDE.md](./02-memory.md)
