---
title: "Custom Skills and Slash Commands"
description: "Pack the steps the factory repeats into skills, each with a short list of tools it may use."
---

# Custom Skills and Slash Commands

Some steps happen on every ticket: sort it, spec it, split it, or prove a bug with a test. This lesson packs each one into a skill. A skill is a folder Claude can load when the work needs it, or that you run by typing its name.

## 1. Hook & Goal

**The problem:** Start from `checkpoint/03-specs` and ask for a bug fix the way most people do.

```prompt
Fix ILI-112 (backlog/ILI-112.md).
```

Claude does good work. It even writes the tests before the fix. But look at git when it is done: there are no commits at all. Nobody can see that a test failed first, so a reviewer must take it on trust. It also tried to run the hidden tests for the ticket, which would spoil them.

A **skill** is a `SKILL.md` file in `.claude/skills/<name>/` that holds the steps for one job. Without one, a developer gets a different process on each run. A product owner cannot see the test that proves the bug. A lead cannot tell a real red test from a story about one.

**Your goal:**

- `.claude/skills/triage/SKILL.md`: names the ticket's type and risk tier and writes `triage.json`.
- `.claude/skills/grill-and-spec/SKILL.md`: asks a person about each open choice, then writes a spec that check-spec accepts.
- `.claude/skills/decompose-epic/SKILL.md`: cuts an epic into tickets with as few blocks as it can.
- `.claude/skills/reproduce-bug/SKILL.md`: commits a failing test, then the fix, so git shows the order.
- A real `/reproduce-bug ILI-112` run saved in `finished/recordings/skills/ILI-112/`.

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

At the start of a session, Claude sees only each skill's name and description. It loads the rest of the file when a task matches, or when you type the name. So the description decides when a skill runs. Anthropic's advice is to write it in the third person, say when to use it, and be a little pushy.

The front of a skill file holds a few settings. Here is the reproduce-bug one.

```yaml
name: reproduce-bug
description: Reproduces a bug ticket as a failing test and commits that test. ...
argument-hint: "<ticket id, for example ILI-112>"
disable-model-invocation: true
allowed-tools:
  - Bash(bun test *)
  - Bash(git commit *)
```

- **argument-hint** shows what to type after the name. The text you type replaces `$ARGUMENTS` in the file.
- **A line that starts with !** runs a command before Claude reads the skill, and puts its output in the text. Each skill uses it to paste in the ticket.
- **disable-model-invocation** means only a person can start the skill. Use it for any skill that commits or changes the outside world.
- **allowed-tools** lets the skill use these tools without asking. It does not block other tools. Keep the list short, and never grant Bash with a star in front. To block a tool, use `disallowed-tools`, or the deny rules of the next lesson.

There is one more setting worth knowing: `context: fork` runs the skill in a fresh sub-agent, so a long job does not fill your chat.

**Pieces:**

| Piece | What it does |
| --- | --- |
| `.claude/skills/triage/SKILL.md` | names the ticket's type and risk tier and writes `triage.json`. |
| `.claude/skills/grill-and-spec/SKILL.md` | asks a person about each open choice, then writes a spec that check-spec accepts. |
| `.claude/skills/decompose-epic/SKILL.md` | cuts an epic into tickets with as few blocks as it can. |
| `.claude/skills/reproduce-bug/SKILL.md` | commits a failing test, then the fix, so git shows the order. |
| A real `/reproduce-bug ILI-112` run saved in `finished/recordings/skills/ILI-112/`. | A real `/reproduce-bug ILI-112` run saved in `finished/recordings/skills/ILI-112/`. |

## 3. Hands-On Steps

### Step 1: Build it

First, keep the naive run above as your baseline. A skill is only worth it if it beats that run on a number you can check.

Then ask Claude for the skills, one at a time. Here is the one that matters most.

```prompt
Make a skill in .claude/skills/reproduce-bug/SKILL.md that fixes a bug ticket test first.
Frontmatter: name, a third-person description that says when to use it, argument-hint "<ticket id>", disable-model-invocation: true, and allowed-tools with only Read, Grep, Glob, Edit, Write, Bash(cat backlog/*), Bash(bun test *), Bash(bun run check), Bash(git add *), Bash(git commit *) and Bash(git log *).
In the body, inject the ticket with !`cat backlog/$ARGUMENTS.md`. Then list the steps: add one test per acceptance line, run that file and check each test fails on an assertion, commit only the test, fix the cause without touching those tests, run bun run check, commit the fix, and write .ai-sdlc/runs/$ARGUMENTS/reproduce.md with the failing line, the passing line and both commit hashes.
Say never to read holdout/ or run bun run holdout.
```

```prompt
Make three more skills in the same shape: triage (writes .ai-sdlc/runs/<id>/triage.json with type, risk from bun run risk, files and open questions), grill-and-spec (asks me each open question, then writes a spec that bun run check-spec accepts) and decompose-epic (splits an epic into child tickets with parent and Covers lines). Grant each one only the tools it needs. Only a skill that commits gets disable-model-invocation.
```

Now start a fresh session and run the skill on the same bug.

```prompt
/reproduce-bug ILI-112
```

**Expect:** Claude finishes and the files named above exist.

**Fix if stuck:** You may see this: The skill does not show up when you type a slash. The folder name and the `name:` line must match. The file must be called `SKILL.md`.

### Step 2: Prove it

```bash
git log --oneline -3
bun run verify 04
```

The log shows a `test(ILI-112)` commit, then a `fix(ILI-112)` commit on top of it. Every line of the verify check says `PASS`.

**Expect:** Every line of the verify check says `PASS`.

**Fix if stuck:** You may see this: Claude asks before each commit. Your grant does not match the command. `Bash(git commit *)` covers `git commit -m "..."`.

## 4. Code Pointer

The code for this lesson is in `factory/`.

**Stuck points:**

- **The skill does not show up when you type a slash.** The folder name and the `name:` line must match. The file must be called `SKILL.md`.
- **The ! command fails.** The skill needs a grant for it, such as `Bash(cat backlog/*)`.
- **Claude asks before each commit.** Your grant does not match the command. `Bash(git commit *)` covers `git commit -m "..."`.
- **You are behind.** Run `git checkout checkpoint/04-skills` and keep going.

**Watch for:**

- A grant that is too wide. `Bash(*)` lets the skill run anything with no prompt, so a skill is only as safe as its list.
- A description that never matches. If Claude does not load a skill when it should, make the description name the words people use, such as "fix", "bug" or "ticket".
- A new test that passes at once. It does not catch the bug. For example, our real run saw that the old test for a good save already passed. So it made the new test start from a conflict instead.
- A skill that changes its own tests to go green. The skill says to stop and explain instead, and the gates lesson makes a check refuse it.

## 5. Self-Check

**Question:** Why should a skill beat the naive run on a number?

**Answer:** A skill is only worth it if it beats the naive run. The win must show on a number you can check. Keep the naive run as your baseline for comparison.

**Results:**

- The naive run made 0 commits, so 0 red tests were shown to come first. It tried the hidden tests 1 time.
- The skill run made 2 commits, with the red test 1 commit before the fix. It tried the hidden tests 0 times, and the hidden tests pass on its fix.

**Next:**

A skill says what Claude should do. It cannot stop what Claude should never do. Next, deny rules and hooks block the dangerous moves and log each one. That is Tool Boundaries and Safety Hooks.
