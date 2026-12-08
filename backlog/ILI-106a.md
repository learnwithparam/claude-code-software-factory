---
id: ILI-106a
title: Guests cannot change issues
type: feature
area: services/api
lesson: Parallel Sub-Agents with Worktrees
holdout: holdout/ILI-106a/
parent: ILI-106
---

# ILI-106a: Guests cannot change issues

Covers ILI-106 AC-1.

Roles (owner, admin, member, guest) already exist on `members.role` and in `Role` in `packages/schema`, but no route reads them. Today a guest such as the seeded `gina` can create, edit and comment on any issue. Add a check in `services/api/src/routes/issues.ts` so a guest can read issues but cannot change them. Owners, admins and members keep the access they have now.

Do not touch tokens, the audit log or member roles. Those are ILI-106b and ILI-106c.

## Acceptance

- AC-1: A guest gets 403 with `{ "error": "..." }` on PATCH /api/issues/:id, and the issue is unchanged (same fields, same version, no outbox row)
- AC-2: A guest gets 403 on POST /api/issues, and no issue is made
- AC-3: A guest gets 403 on POST /api/issues/:id/comments, and no comment is made
- AC-4: A guest can still GET /api/issues and GET /api/issues/:id
- AC-5: An owner, admin or member can still create, edit and comment on issues
- AC-6: An issue in another workspace still gets 404 for a guest, not 403, so its id does not leak
