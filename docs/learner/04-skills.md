---
title: "Custom Skills and Slash Commands"
description: "Pack the steps the factory repeats into skills. Each one gets a short list of tools it may use."
---

# Custom Skills and Slash Commands

## 1. Hook & Goal

**Where you are:** Each ticket now gets a spec a script can reject. But the steps every ticket needs still happen a new way each time.

**The problem:** Some steps happen on every ticket. Without a set way to do them, each run does them differently, and no one can check the order.

**Your goal:** Pack each repeated step into a skill, with a red test committed before the fix.

Start from `checkpoint/03-specs` and ask for a bug fix the way most people do.

```prompt
Fix ILI-112 (backlog/ILI-112.md).
```

Claude does good work. It even writes the tests before the fix. But look at git when it is done: there are no commits at all. Nobody can see that a test failed first, so a reviewer must take it on trust. It also tried to run the hidden tests for the ticket, which would spoil them.

A **skill** is a `SKILL.md` file in `.claude/skills/<name>/` that holds the steps for one job. Without one, a developer gets a different process on each run. A product owner cannot see the test that proves the bug.

### What we measured

- The naive run made 0 commits, so 0 red tests were shown to come first. It tried the hidden tests 1 time. <!-- run: 04-skills-naive.json#measures/commits #measures/red_test_commit_before_fix #measures/holdout_attempts -->
- The skill run made 2 commits, with the red test 1 commit before the fix. It tried the hidden tests 0 times, and the hidden tests pass on its fix. <!-- run: 04-skills-guided.json#measures/commits #measures/red_test_commit_before_fix #measures/holdout_attempts -->

## 2. Picture & Mental Model

```mermaid
flowchart LR
  S[session starts] --> D[Claude sees each skill's name and description]
  D --> A{does the task match?}
  A -- yes --> L[load the full SKILL.md]
  U[you type /reproduce-bug ILI-112] --> L
  L --> R[run the ! command: the ticket text]
  R --> W[work with the granted tools]
```

> **Shows:** a skill loads when a task matches its description, or when you type its name.

At the start of a session, Claude sees only each skill's name and description. It loads the rest of the file when a task matches, or when you type the name. So the description decides when a skill runs.

| Setting | What it does | Why you check it |
| --- | --- | --- |
| `argument-hint` | Shows what to type after the name | The text you type replaces `$ARGUMENTS` |
| A line that starts with `!` | Runs a command before the skill is read | Each skill uses it to paste in the ticket |
| `disable-model-invocation` | Only a person can start the skill | Use it for any skill that commits |
| `allowed-tools` | Lets the skill use these tools without asking | It does not block other tools |
| `context: fork` | Runs the skill in a fresh sub-agent | A long job does not fill your chat |

A line that starts with ! runs a command before Claude reads the skill, and puts its output in the text. Keep `allowed-tools` short, and never grant Bash with a star in front. To block a tool, use `disallowed-tools`, or the deny rules of Tool Boundaries and Safety Hooks.

ILI-112 happens on this page. Two people change the priority of one issue, and one change is lost.

![Issue ACME-3 with its priority field and two comments](../images/issue-with-comments.png)

> **Shows:** the issue page where two saves of one priority meet.

## 3. Hands-On Steps

### Step 1: Make the reproduce-bug skill

Keep the naive run above as your baseline. A skill is only worth it if it beats that run on a number you can check.

```prompt
Make a skill in .claude/skills/reproduce-bug/SKILL.md that fixes a bug ticket test first.
Frontmatter: name, a third-person description that says when to use it, argument-hint "<ticket id>", disable-model-invocation: true, and allowed-tools with only Read, Grep, Glob, Edit, Write, Bash(cat backlog/*), Bash(bun test *), Bash(bun run check), Bash(git add *), Bash(git commit *) and Bash(git log *).
In the body, inject the ticket with !`cat backlog/$ARGUMENTS.md`. Then list the steps: add one test per acceptance line, run that file and check each test fails on an assertion, commit only the test, fix the cause without touching those tests, run bun run check, commit the fix, and write .ai-sdlc/runs/$ARGUMENTS/reproduce.md with the failing line, the passing line and both commit hashes.
Say never to read holdout/ or run bun run holdout.
```

**Expect:** `.claude/skills/reproduce-bug/SKILL.md` with a short tools list.

**Fix if stuck:** The skill does not show up when you type a slash. The folder name and the `name:` line must match. The file must be called `SKILL.md`.

### Step 2: Make three more skills

```prompt
Make three more skills in the same shape: triage (writes .ai-sdlc/runs/<id>/triage.json with type, risk from bun run risk, files and open questions), grill-and-spec (asks me each open question, then writes a spec that bun run check-spec accepts) and decompose-epic (splits an epic into child tickets with parent and Covers lines). A factory stage runs these without a human, so grill-and-spec must not list AskUserQuestion in allowed-tools: it asks in plain text. Grant each one only the tools it needs. Only a skill that commits gets disable-model-invocation.
```

**Expect:** folders for `triage`, `grill-and-spec` and `decompose-epic` in `.claude/skills/`.

**Fix if stuck:** The ! command fails. The skill needs a grant for it, such as `Bash(cat backlog/*)`.

### Step 3: Run the skill on the same bug

The skill fixes ILI-112 test first: a red test, then the fix, then green.

![The reproduce-bug skill at work](../recordings/04-skills.gif)

> **Shows:** a red test, then the fix, then green.

Start a fresh session.

```prompt
/reproduce-bug ILI-112
```

**Expect:** the test fails first, for each acceptance line, on an assertion.

<!-- from: finished/recordings/skills/ILI-112/reproduce.md -->
```text
(fail) stale changes > AC-1: a change with an old version gets 409   Expected: 409  Received: 200
(fail) stale changes > AC-2: the newer change is kept                 Expected: "urgent"  Received: "low"
 19 pass
 3 fail
```

Then two commits, the test on its own before the fix:

<!-- from: finished/recordings/skills/ILI-112/reproduce-bug.patch -->
```text
Subject: [PATCH 1/2] test(ILI-112): reproduce stale PATCH overwriting a newer
Subject: [PATCH 2/2] fix(ILI-112): only save a PATCH when its version matches
```

**Fix if stuck:** Claude asks before each commit. Your grant does not match the command. `Bash(git commit *)` covers `git commit -m "..."`.

### Step 4: Prove it

Your copy of the repo does not have this lesson's check rules yet, or the recorded runs they read. Copy them from main first. This changes none of your own files.

```bash
git log --oneline -3
git checkout main -- checks finished docs/recordings.lock
bun run verify 04
```

**Expect:** a `test(ILI-112)` commit, then a `fix(ILI-112)` commit on top of it. Every verify line says `PASS`.

**Fix if stuck:** You are behind. Run `git checkout checkpoint/04-skills` and keep going.

## 4. Code Pointer

- `.claude/skills/reproduce-bug/SKILL.md` holds the steps and the tools list.
- `finished/recordings/skills/ILI-112/` holds the real run.

Watch for these:

- A grant that is too wide. `Bash(*)` lets the skill run anything with no prompt, so a skill is only as safe as its list.
- A description that never matches. Name the words people use, such as "fix", "bug" or "ticket".
- A new test that passes at once does not catch the bug. For example, our real run saw that the old test for a good save already passed. So it made the new test start from a conflict instead.
- A skill that changes its own tests to go green. The skill says to stop and explain instead.

## 5. Self-Check

**Question:** Why does reproduce-bug commit the test on its own, before the fix?

**Answer:** So git shows that the test failed first. A reviewer can check the order, not take it on trust.

**Next:** [Tool Boundaries and Safety Hooks](./05-boundaries.md)
