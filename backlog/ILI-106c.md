---
id: ILI-106c
title: Rotate my API token
type: feature
area: services/api
lesson: Parallel Sub-Agents with Worktrees
holdout: holdout/ILI-106c/
parent: ILI-106
blocked_by: ILI-106a
---

# ILI-106c: Rotate my API token

Covers ILI-106 AC-3.

A token in the `tokens` table works forever. Add POST /api/tokens/rotate. It makes a new random token for the caller, deletes the caller's old token, and returns `{ "token": "..." }` with 200. Do both writes in one `db.transaction(...)`. `src/auth.ts` already looks tokens up in the table, so a deleted token fails with 401 without other changes. `src/auth.ts` and `src/db.ts` are high risk: keep the change small.

Any role can rotate its own token. This ticket does not gate issue edits (ILI-106a) or change roles (ILI-106b).

## Acceptance

- AC-1: After POST /api/tokens/rotate, the old token gets 401 on GET /api/me
- AC-2: The new token from the reply works on GET /api/me and picks the same member
- AC-3: The new token is not the old one, and two rotations give two different tokens
- AC-4: Rotating one member's token does not change any other member's token
- AC-5: POST /api/tokens/rotate without a valid token gets 401
