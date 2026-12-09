---
id: ILI-106b
title: Change a member's role, with an audit log
type: feature
area: services/api
lesson: Parallel Sub-Agents with Worktrees
holdout: holdout/ILI-106b/
parent: ILI-106
blocked_by: ILI-106a
---

# ILI-106b: Change a member's role, with an audit log

Covers ILI-106 AC-2.

There is no way to change a member's role today, and nothing records who changed what. Add PATCH /api/members/:id. Its body is `{ "role": "..." }` and sets role to owner, admin, member or guest. Check it with `jsonBody` and `Role` from `packages/schema`. Reply 200 with the member, including its new role. Add an `audit_log` table in `src/db.ts` and GET /api/audit to read it. Each audit row has the fields actorId, memberId, from, to and at. The role update and its audit row are written in one `db.transaction(...)`. Time comes from `context.get("now")()`.

Only an owner or admin can change roles. This ticket does not gate issue edits (ILI-106a) or touch tokens (ILI-106c).

## Acceptance

- AC-1: An owner or admin can PATCH /api/members/:id, gets 200 with the new role, and GET /api/members then shows it
- AC-2: Every successful role change writes one audit row: actorId (who made it), memberId, from (old role), to (new role) and at (the time)
- AC-3: GET /api/audit returns the workspace's audit rows, newest first
- AC-4: A member or guest gets 403 on PATCH /api/members/:id, even on their own row, the role is unchanged and no audit row is written
- AC-5: A role that is not owner, admin, member or guest gets 400 and no audit row
- AC-6: A member in another workspace gets 404, and GET /api/audit never shows another workspace's rows
