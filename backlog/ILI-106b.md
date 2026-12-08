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

There is no way to change a member's role today, and nothing records who changed what. Add PATCH /api/members/:id/role. Its body sets role to owner, admin, member or guest. Check it with `jsonBody` and `Role` from `packages/schema`. Add an `audit_log` table in `src/db.ts` and GET /api/audit to read it. The role update and its audit row are written in one `db.transaction(...)`. Time comes from `context.get("now")()`.

Only an owner or admin may change roles. This ticket does not gate issue edits (ILI-106a) or touch tokens (ILI-106c).

## Acceptance

- AC-1: An owner or admin can PATCH /api/members/:id/role, and GET /api/members then shows the new role
- AC-2: Every successful role change writes one audit row with who made it, which member, the old role, the new role and the time
- AC-3: GET /api/audit returns the workspace's audit rows, newest first
- AC-4: A member or guest gets 403 on PATCH /api/members/:id/role, the role is unchanged and no audit row is written
- AC-5: A role that is not owner, admin, member or guest gets 400 and no audit row
- AC-6: A member in another workspace gets 404, and GET /api/audit never shows another workspace's rows
