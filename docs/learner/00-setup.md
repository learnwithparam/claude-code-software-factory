---
title: "Setup: get your machine ready"
description: "Install the tools, sign in to Claude Code, and see every check pass."
---

# Setup: get your machine ready

Do this before the workshop starts. When you are done, one command says your machine is ready.

## What you need

- **Bun,** which runs the code, the tests and the checks. Get it from bun.sh.
- **git,** which moves you between the saved states of the repo.
- **Claude Code,** signed in to a Claude Pro or Max plan. Claude does the building.
- **Rust,** only for the port tickets. Install it with rustup from rustup.rs.

You do not need an API key. Your plan pays for every run.

## Get the repo and install

```bash
git clone https://github.com/learnwithparam/claude-code-software-factory.git
cd claude-code-software-factory
bun install
```

## Run the doctor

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
A `FAIL` line comes with a "Try next" line. Do what it says and run the doctor again.

## Sign in to Claude Code

Start Claude in the repo folder and sign in with your plan.

```bash
claude
```

Inside Claude, type `/login` and pick your Claude account.
Then ask Claude to look around, so you know it can read the repo.

```prompt
Read the README and the backlog folder. Tell me in three lines what this repo is.
```

## A key in your shell bills that key

If `ANTHROPIC_API_KEY` is set in your shell, headless runs bill that key, not your plan.
The doctor warns you when it sees one.
To use your plan, unset it in the shell where you run Claude.

```bash
unset ANTHROPIC_API_KEY
```

## Run every check

The doctor checks your machine. Then the lint and test checks pass.

![The doctor, then the checks](../recordings/00-setup.gif)

```bash
bun run check
```

Each check prints `ok` or `FAIL` with its name. The run ends green when every check passes.
No check calls a model, so this costs you nothing.

## If something goes wrong

Read [troubleshooting](troubleshooting.md). It lists the problems people hit most, and the fix for each.
