---
title: "Workshop: Hooks that block the risky move"
description: "Stop the agent from reading hidden tests, and log every block."
---

# Hooks that block the risky move

## 1. Hook & Goal

**The problem:** A rule in CLAUDE.md is advice. Claude read the hidden tests anyway.

**Your goal:** A hook that blocks the read and logs it.

## 2. Picture & Mental Model

```mermaid
sequenceDiagram
    participant C as Claude
    participant H as Hook
    C->>H: Read holdout file
    H-->>C: exit 2, blocked
```

| Piece | What it does |
| --- | --- |
| Hook | Runs before each tool call |

## 3. Hands-On Steps

### Step 1: Add the hook

```bash
git checkout checkpoint/05-boundaries
```

In lab one you saw the leak. Ask Claude to add the hook.

```prompt
Write the PreToolUse hook in .claude/hooks/pre-tool.ts and implement the block.
```

**Expect:** The read is blocked.

**Fix if stuck:** If the hook never runs, ask Claude to add it to settings.

## 4. Code Pointer

The hook lives in `.claude/hooks/pre-tool.ts`.

## 5. Self-Check

**Question:** Why is a string guard not a sandbox?

**Answer:** Our hold is the verify script.

**Results:**

The hook blocked 12 of 12 risky calls. The demo run took TBD-dry-run.

See [the run](../runs/m05-2026.json) and `docs/runs/m05.json`.

**Next:** Read the Claude Code docs on hooks.
