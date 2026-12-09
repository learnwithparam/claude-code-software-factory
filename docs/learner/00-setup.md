---
title: "Setup: get your machine ready"
description: "Install the tools and sign in to Claude Code. Then see every check pass."
---

# Setup: get your machine ready

## 1. Hook & Goal

**The app:** iLinear is a small issue tracker. A team keeps its tickets in it, and a sync worker sends each change on to other tools.

**The problem:** A team has forty tickets in its backlog, and Claude can write code for each one. Who proves that each change does what its ticket says, and that the work already shipped still works? This course builds that proof into a factory, so a ticket reaches a pull request only when the checks pass.

**Your goal:** Get your machine ready, so the first factory run can start.

You need four tools.

- **Bun,** which runs the code, the tests and the checks. Get it from bun.sh.
- **git,** which moves you between the saved states of the repo.
- **Claude Code,** signed in. Claude does the building.
- **Rust.** `bun run check` builds and tests the Rust engine. Install it with rustup from rustup.rs.

## 2. Picture & Mental Model

```mermaid
flowchart LR
  C[clone] --> I[bun install]
  I --> L[sign in to Claude Code]
  L --> D[bun run doctor]
  D --> K[bun run check]
  D -- FAIL --> T[do the Try next line]
  T --> D
```

> **Shows:** the doctor loops until every line passes, then the checks run.

| Command | What it proves |
| --- | --- |
| `bun run doctor` | Each tool is there, and Claude Code is signed in |
| `bun run check` | The repo builds, lints and passes its tests on your machine |

Claude Code works with a Pro or Max plan or with an API key. In a run with `claude -p`, a key set in your shell is the one it uses. The doctor prints an `info` line when it sees a key, so you know which one this machine will use.

No check calls a model, so `bun run check` costs you nothing.

## 3. Hands-On Steps

### Step 1: Get the repo and install

```bash
git clone https://github.com/learnwithparam/claude-code-software-factory.git
cd claude-code-software-factory
bun install
cargo fetch --manifest-path crates/ilinear-engine/Cargo.toml
```

**Expect:** `bun install` ends with a count of installed packages.

**Fix if stuck:** `bun: command not found`. Install Bun from bun.sh, then open a new shell.

### Step 2: Get the test browser

```bash
bunx playwright install --with-deps chromium
```

On Linux, `--with-deps` also adds the system libraries the browser needs. A fresh VPS or container has none of them. On a Mac the flag does nothing extra.

**Expect:** the download ends with no error.

**Fix if stuck:** On Linux it can ask for your sudo password. Give it, or ask whoever runs the machine.

### Step 3: Sign in to Claude Code

Start Claude in the repo folder.

```bash
claude
```

Inside Claude, type `/login` and pick your Claude account. Then ask Claude to look around.

```prompt
Read the README and the backlog folder. Tell me in three lines what this repo is.
```

**Expect:** three lines about an issue tracker and a factory course.

**Fix if stuck:** Claude says it is not signed in. Type `/login` again and finish the sign in.

### Step 4: Run the doctor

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

**Expect:** every line says `ok`, and the last line says `ready`.

**Fix if stuck:** A `FAIL` line comes with a "Try next" line. Do what it says and run the doctor again.

### Step 5: Run every check

The doctor checked your machine. Now the repo checks itself: lint, types, tests and the course checks. It takes a few minutes.

![The doctor, then the checks](../recordings/00-setup.gif)

> **Shows:** the doctor passing, then each check printing `ok`.

```bash
bun run check
```

**Expect:** each check prints `ok` with its name, and the run ends green.

**Fix if stuck:** Read [troubleshooting](troubleshooting.md). It lists the problems people hit most, and the fix for each.

## 4. Code Pointer

- `scripts/doctor.ts` holds every doctor line and its "Try next" hint.
- `scripts/checks/` holds each step that `bun run check` runs, in name order.

## 5. Self-Check

**Question:** Does `bun run check` spend any of your Claude usage?

**Answer:** No. No check calls a model, so it costs nothing.

**Next:** [Factory Blueprint](./01-blueprint.md)
