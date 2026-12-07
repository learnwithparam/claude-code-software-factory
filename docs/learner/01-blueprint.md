---
title: "Factory Blueprint"
description: "Put the factory in two files, so every stage hands a real file to the next one."
---

# Factory Blueprint

A factory is a line of stages. Each stage reads one file and writes the next one. This lesson writes that line down, so a program can run it and a person can check it.

## The problem

Start Claude Code in the repo, at `checkpoint/00-start`, and give it the plain ask a team would give.

```prompt
Triage and plan ILI-101
```

The answer reads well. Claude finds both leaks, rates the risk, and writes a plan. Then look at the disk.

```bash
git status --short
ls .ai-sdlc/runs/ILI-101
```

Nothing changed, and the run folder is not there. The plan lives only in the chat. When the chat ends, the plan ends. The next stage has nothing to read, no one can approve it, and no program can check it.

A **handoff file** is the file one stage writes for the next stage to read. Without handoff files, every stage starts from zero. That costs a developer a re-run, a lead a review with no record, and a manager a factory that cannot be audited.

## What you build

Two files in `.ai-sdlc/`:

- `workflows.json` lists the stages: triage, spec, build, verify, review, pr. For each stage it names the file it reads, the file it writes, and the human gate where a person signs off.
- `governance.json` rates every path by risk. For example, a secret file is high. A web page is medium. A doc is low. It also lists the paths no agent may touch, and the imports no layer may make.

The factory board shows each run by stage. Here the recorded ILI-107 run waits for merge-approval.

![The factory board with ILI-107 in the PR open column](../images/factory-board.png)

## How it works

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

Each arrow is a file. A red verify or a review that asks for changes goes back to build. Each loop has a limit. A run that hits the limit stops in `needs_human` and asks a person.

`bun run factory <ID>` reads these files and walks the stages. When a piece is missing, it stops and names the stage. That message tells you where your factory ends today.

## Build it

The factory stops where its first skill is missing. The risk command calls the secrets file high.

![The factory stops and the risk command](../recordings/01-blueprint.gif)

Ask Claude to write the blueprint. Leaders on the call own `governance.json`: read the tiers out loud and change any you disagree with.

```prompt
Set up the factory blueprint for this repo. Read factory/schema.ts and the files in factory/templates first.
1. Write .ai-sdlc/workflows.json: six stages, triage, spec, build, verify, review, pr. Each stage's input is the output of the stage before it. Spec stops for plan-approval and pr stops for merge-approval. A red verify and a review that asks for changes both go back to build, at most 2 rounds, and a run that runs out of rounds ends in needs_human.
2. Write .ai-sdlc/governance.json: risk tiers by path for this repo (secrets, auth, migrations, the sync worker and the Rust crate are high), approvals per tier, protected paths no agent may edit (CI, hooks, settings, governance, gates, holdout, verify), secret paths, and the rule that apps/web and packages may not import from services.
Do not write gates.json yet.
```

To see where this ends, run the finished factory in a second folder. It replays a saved run, so no model is called.

```bash
git worktree add ../factory-08 checkpoint/08-capstone
cd ../factory-08 && bun install && bun run factory ILI-107 --replay
```

The last line it prints is the end state you build toward:

```text
factory: ILI-107 reached draft_pr (.ai-sdlc/replays/ILI-107)
```

Go back to your own folder for the rest of this lesson.

Then ask where the factory stops now.

```prompt
Run bun run factory ILI-101 and bun run risk services/api/src/secrets/index.ts. Tell me what each printed and why.
```

## Prove it

```bash
bun run verify 01
```

Every line says `PASS`. The factory no longer stops at the blueprint. It stops at triage, because the triage skill does not exist yet. A later lesson builds it.

```text
stopped at triage: no .claude/skills/triage/SKILL.md
```

## Stuck points

- **Claude asks to run a command and stops.** Say yes, or run the command yourself and paste the output back.
- **The factory still stops at the blueprint.** Run `bun run factory ILI-101` and fix the first file it names.
- **Risk prints `low` for a secret file.** The high tier has no path that matches. Ask Claude to add `services/api/src/secrets/**` to it.
- **You are behind.** Run `git checkout checkpoint/01-blueprint` and keep going.

## What to watch for

- A stage whose input is not the output of the stage before it. The factory rejects it, and it should.
- A loop with no limit. A stuck build would run all night.
- Governance that only an engineer can read. A lead should be able to read the tiers and say yes.
- Two things called workflows. Claude Code can save a script that starts many sub-agents in a `.claude/workflows/` folder. Our `.ai-sdlc/workflows.json` is not that. It is a plain map of stages that our factory reads, so it works with any tool.

## Results

- The plain ask wrote 0 handoff files, in 8 turns. The plan stayed in the chat. <!-- run: 01-naive-triage.json#measures/handoff_files #claude/num_turns -->
- It called the change medium risk in its own words. `bun run risk` on the same files says high, because one of them is the secrets folder. Only the second answer is a record a program can check.
- With the blueprint in place, the factory run moves past the blueprint and names triage as the next gap.

## Where to go next

You do: this has two parts. Leaders fill in [the risk and merge sheet](../leaders/risk-and-merge-policy.md): tiers, approvals, the WIP limit and who merges. Engineers then put that sheet and the stage graph into the two files.

The factory now knows its stages. Next, Claude needs to know the project, without reading a long file every time. That is Project Memory with CLAUDE.md.
