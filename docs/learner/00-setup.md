---
title: "Setup: get your machine ready"
description: "Install the tools, sign in to Claude Code, and see every check pass."
---

# Setup: get your machine ready

Do this before the workshop starts. When you are done, one command says your machine is ready.

## 1. Hook & Goal

**The problem:** A workshop step fails and you cannot tell why. Often a tool is missing or Claude Code is not signed in. You see `FAIL` in a check, or Claude stops with a sign-in error.

**Your goal:** A machine where `bun run doctor` ends with `doctor: ready` and `bun run check` ends green. You do not need an API key. Your plan pays for every run.

## 2. Picture & Mental Model

```mermaid
flowchart LR
  C[clone the repo] --> I[bun install]
  I --> D[bun run doctor]
  D --> L[sign in to Claude Code]
  L --> K[bun run check]
```

Each arrow is a command you run once. The doctor tells you what is missing before a lesson fails.

| Tool | What it does | How you know it works |
| --- | --- | --- |
| Bun | Runs the code, the tests and the checks | `bun run doctor` prints `ok` for it |
| git | Moves you between the saved states of the repo | `git status` runs |
| Claude Code | Does the building, signed in to a Claude Pro or Max plan | Claude answers in the repo folder |
| Rust | Only for the port tickets | The doctor prints `--` when it is missing, and that is fine |

## 3. Hands-On Steps

### Step 1: Get the repo and install

```bash
git clone https://github.com/learnwithparam/claude-code-software-factory.git
cd claude-code-software-factory
bun install
```

**Expect:** The install ends with no error.

**Fix if stuck:** If `bun` is not found, get it from bun.sh and open a new terminal. If `git` is not found, install git first.

### Step 2: Run the doctor

The doctor checks each tool and prints one line per check.

```bash
bun run doctor
```

For example, a ready machine ends like this:

```text
  ok    Claude Code signed in
  --    Rust cargo not found  (install Rust from rustup.rs for the port tickets)
doctor: ready, 6 of 6 required checks pass.
```

A line with `--` is optional. Rust is the only optional line.

**Expect:** The last line says `doctor: ready`.

**Fix if stuck:** A `FAIL` line comes with a "Try next" line. Do what it says and run the doctor again.

### Step 3: Sign in to Claude Code

Start Claude in the repo folder and sign in with your plan.

```bash
claude
```

Inside Claude, type `/login` and pick your Claude account. Then ask Claude to look around, so you know it can read the repo.

```prompt
Read the README and the backlog folder. Tell me in three lines what this repo is.
```

**Expect:** Claude answers in three lines about the repo.

**Fix if stuck:** If Claude asks you to sign in again, type `/login` and pick your account.

### Step 4: Know which key is billed

If `ANTHROPIC_API_KEY` is set in your shell, headless runs bill that key, not your plan. The doctor warns you when it sees one. To use your plan, unset it in the shell where you run Claude.

```bash
unset ANTHROPIC_API_KEY
```

**Expect:** The doctor stops warning about a key.

**Fix if stuck:** Run the doctor again in the same shell where you ran `unset`.

### Step 5: Run every check

```bash
bun run check
```

Each check prints `ok` or `FAIL` with its name. No check calls a model, so this costs you nothing.

**Expect:** The run ends green when every check passes.

**Fix if stuck:** Read [troubleshooting](troubleshooting.md). It lists the problems people hit most, and the fix for each.

## 4. Code Pointer

The doctor lives in `scripts/doctor.ts`, and the checks run from `scripts/check.ts`.

## 5. Self-Check

**Question:** Why run the doctor before the first lesson?

**Answer:** The doctor names every missing tool in one run. You fix them now and not in the middle of a lesson.

**Next:** Start with [Factory Blueprint](01-blueprint.md).
