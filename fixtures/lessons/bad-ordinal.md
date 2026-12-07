---
title: "Workshop: Hooks that block the risky move"
description: "Stop the agent from reading hidden tests, and log every block."
---

# Hooks that block the risky move

## The problem

A rule in CLAUDE.md is advice. Claude read the hidden tests anyway.

## What you build

- **A hook,** which is code that runs before each tool call.

## How it works

```mermaid
sequenceDiagram
    participant C as Claude
    participant H as Hook
    C->>H: Read holdout file
    H-->>C: exit 2, blocked
```

## Build it

```bash
git checkout checkpoint/05-boundaries
```

In lab one you saw the leak. Ask Claude to add the hook.

```prompt
Write the PreToolUse hook in .claude/hooks/pre-tool.ts and implement the block.
```

## Prove it

Run `bun run verify 05`. Break it on purpose: remove the hook and run it again.

## Stuck points

| What you see | Why | What to do |
| --- | --- | --- |
| The hook never runs | Settings do not name it | Ask Claude to add it to settings |

## What to watch for

- **A string guard is not a sandbox.** Our hold is the verify script.

## Results

The hook blocked 12 of 12 risky calls. <!-- run: m05.json#measures/hooks.blocked #measures/hooks.total -->
The demo run took TBD-dry-run.

See [the run](../runs/m05-2026.json) and `docs/runs/m05.json`.

## Where to go next

- Read the Claude Code docs on hooks.
