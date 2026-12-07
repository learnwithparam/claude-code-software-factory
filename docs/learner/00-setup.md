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
- **Rust.** `bun run check` builds and tests the Rust engine. Install it with rustup from rustup.rs, then fetch the engine's crates:

```bash
cargo fetch --manifest-path crates/ilinear-engine/Cargo.toml
```

You do not need an API key. Your plan pays for every run.

## Get the repo and install

```bash
git clone https://github.com/learnwithparam/claude-code-software-factory.git
cd claude-code-software-factory
bun install
```

Then get the browser that the browser tests use:

```bash
bunx playwright install --with-deps chromium
```

On Linux, `--with-deps` also adds the system libraries the browser needs.
A fresh VPS or container has none of them. On a Mac the flag does nothing extra.
On Linux it may ask for your sudo password.

## Run the doctor

The doctor checks each tool and prints one line per check.

```bash
bun run doctor
```

For example, a ready machine ends like this:

```text
  ok    Rust cargo 1.99.1
  ok    Claude Code 2.1.337
  ok    Claude Code signed in
doctor: ready, 7 of 7 required checks pass.
```

Every line is required.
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

## Any Claude Code login works

Claude Code works with a Pro or Max plan or with an API key.
In a run with `claude -p`, a key set in your shell is the one it uses.
The doctor prints an `info` line when it sees a key, so you know which one this machine will use.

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
