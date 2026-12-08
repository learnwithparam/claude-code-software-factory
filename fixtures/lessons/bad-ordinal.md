---
title: "Workshop: Hooks that block the risky move"
description: "Stop the agent from reading hidden tests, and log every block."
---

# Hooks that block the risky move

## 1. Hook & Goal

**The problem:** A rule in CLAUDE.md is advice. Claude read the hidden tests anyway.

**Your goal:** In lab one, a hook blocks every risky call and logs it.

### What we measured

The hook blocked 12 of 12 risky calls. <!-- run: m05.json#measures/hooks.blocked #measures/hooks.total -->
The demo run took TBD-dry-run.

See [the run](../runs/m05-2026.json) and `docs/runs/m05.json`.

## 2. Picture & Mental Model

```mermaid
sequenceDiagram
    participant C as Claude
    participant H as Hook
    C->>H: Read holdout file
    H-->>C: exit 2, blocked
```

| Piece | What it shows | Why you check it |
| --- | --- | --- |
| Hook | The call it blocked | Proof the block ran |

## 3. Hands-On Steps

### Step 1: Ask Claude for the hook

```bash
git checkout checkpoint/05-boundaries
```

```prompt
Write the PreToolUse hook in .claude/hooks/pre-tool.ts and implement the block.
```

**Expect:** `exit 2` when Claude reads a hidden test.

**Fix if stuck:** Ask Claude to add the hook to settings.

## 4. Code Pointer

- `.claude/hooks/guard.ts` holds the block.

## 5. Self-Check

**Question:** Why is a rule in CLAUDE.md not enough?

**Answer:** A rule is advice. A hook runs on every call.

**Next:** [Gates](./07-gates.md)
