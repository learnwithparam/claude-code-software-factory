---
title: "Troubleshooting"
description: "Find the line you see, then do what the table says."
---

# Troubleshooting

## 1. Hook & Goal

**The problem:** An error line stops you, and the fix is not in the line itself.

**Your goal:** Find the line you see in a table below, and get going again in a minute.

## 2. Picture & Mental Model

```mermaid
flowchart LR
  E[an error line] --> W{where did it come from?}
  W -- doctor --> S[Setup table]
  W -- bun run check --> C[Checks table]
  W -- Claude --> A[Claude Code table]
  W -- git --> G[Git table]
```

> **Shows:** pick the table by the tool that printed the line.

| You see | What to do |
| --- | --- |
| `bun: command not found` | Install Bun from bun.sh, then open a new shell. |
| `FAIL  packages installed` | Run `bun install` in the repo folder. |
| `FAIL  Claude Code not found` | Install Claude Code with the line the doctor prints. |
| `FAIL  Claude Code not signed in` | Run `claude`, type `/login`, and sign in. |
| An `info` line that `ANTHROPIC_API_KEY` is set | Headless runs will use that key. Any Claude Code login works, so nothing needs to change. |
| `--    Rust cargo not found` | Install Rust with rustup. `bun run check` needs it. |
| `platform win32` | Work inside WSL. The hooks and paths need a Unix shell. |

## 3. Hands-On Steps

### Step 1: Fix a failing check

| You see | What to do |
| --- | --- |
| `FAIL lint` | Run `bunx biome check --write .` and look at what is left. |
| `FAIL typecheck` | Run `bun run typecheck` and fix the first error it names. |
| `FAIL tests` | Run `bun test` and read the first failing test. |
| `FAIL plain-english` | Split the long sentence, or swap the hard word it names. |
| `FAIL readable` | Rename the short name, or split the long line it names. |
| `FAIL pictures`, and it says a picture needs a caption | Add a line under the picture that starts with `> **Shows:**` and says what it shows. |
| `FAIL 50-e2e`, and it says the host system is missing dependencies | Run `bunx playwright install --with-deps chromium`. Linux needs the browser's system libraries. |

For example, a long sentence in a page fails like this.

```text
docs/learner/03-specs.md: 31-word sentence "When you write a spec you should..."; split it
```

**Expect:** the check passes once the first error it names is fixed.

**Fix if stuck:** Ask Claude to read the failing output and fix only that line.

### Step 2: Steer Claude Code

| You see | What to do |
| --- | --- |
| Claude asks before a command | Say yes when the command is one you expect. |
| A hook blocks a command | Read the reason it prints. The hook is doing its job. |
| Claude edits a file you did not expect | Press Escape, then ask it to undo that change. |
| A usage limit message | Wait for the limit to reset, or switch to a smaller model with `/model`. |

When Claude seems lost, ask it to stop and say what it knows.

```prompt
Stop. Tell me what you changed so far, what is left, and what you are not sure about.
```

**Expect:** a short list of changes, open work and doubts.

**Fix if stuck:** Start a fresh session with `/clear` and paste that list in.

### Step 3: Get back to a checkpoint

| You see | What to do |
| --- | --- |
| `pathspec 'checkpoint/...' did not match` | Run `git fetch --tags`, then try again. |
| Local changes block a checkout | Save them on a branch with `git switch -c my-work`, then `git commit -am "my work"`. Then check out the tag. |

**Expect:** `git checkout checkpoint/NN-name` works with no error.

**Fix if stuck:** Run `git status` and read which files block you.

## 4. Code Pointer

- `scripts/doctor.ts` prints each setup line and its "Try next" hint.
- `scripts/checks/` holds each step behind a `FAIL` name.

## 5. Self-Check

**Question:** A hook blocked a command. Is turning the hook off the right fix?

**Answer:** No. Read the reason it prints. The hook is doing its job.

**Next:** [Setup](./00-setup.md)
