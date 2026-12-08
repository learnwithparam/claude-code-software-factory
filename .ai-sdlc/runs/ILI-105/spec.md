# Spec: ILI-105 Notification inbox

## Acceptance

- AC-1: GET /api/inbox returns the member's notifications, newest first. Test: services/api/tests/inbox.test.ts
- AC-2: POST /api/inbox/:id/read sets readAt. Test: services/api/tests/inbox.test.ts
- AC-3: Assigning an issue creates an assigned notification for the assignee. Test: services/api/tests/inbox.test.ts
- AC-4: A member never sees another member's notifications. Test: services/api/tests/inbox.test.ts

## Product owner answers

- A mention is `@` followed by a member id, like `@mem-123`.
- Assigning an issue to yourself makes no notification.
- Only the assignee counts as "on the issue" for state and comment changes.
- GET /api/inbox returns a bare JSON array, not an object.

## Non-goals

- The web inbox page in apps/web. Every AC is api only, so it comes in a later ticket.
- Unread counts, badges, push, email, or real-time delivery.
- Paging, filters, "mark all read", and deleting notifications.
- Webhook or outbox events for notifications.

## Assumptions

- Use the `notifications` table that `src/db.ts` already makes. No schema change.
- Kinds are `assigned`, `mentioned`, `state_changed` and `commented`.
- An item has id, issueId, kind, readAt and createdAt, in camel case; readAt is null until read.
- Ids use the prefix `ntf-` and a UUID.
- Assigning counts on both create (POST /api/issues) and change (PATCH), whenever assigneeId moves to a new member.
- A mention only counts if the id is a member of the same workspace. Unknown ids are ignored.
- Mentioning yourself makes no notification, like self-assignment.
- The actor never gets a state_changed or commented notification for their own change.
- If a comment both mentions the assignee and is a comment on their issue, they get one `mentioned` item, not two.
- Reading a notification that is not yours, or does not exist, gets 404 (not 403), so ids do not leak.
- Reading an already read notification returns 200 and keeps the first readAt.
- POST /api/inbox/:id/read returns the updated notification.
- Ties in createdAt fall back to id order, so newest first is stable.
- Time comes from `context.get("now")()`, so tests can fix the clock.
- Notification rows are written in the same transaction as the issue change.

## Plan

1. Add `src/inbox.ts`: insert, list for a member, and mark read, all scoped by member id.
2. Add `src/routes/inbox.ts` with GET / and POST /:id/read; mount it under /api in `src/app.ts`.
3. In `src/routes/issues.ts`, write notifications inside the create, patch and comment transactions.
4. Add the item shape to `packages/schema` and the client in `src/routes.ts`.
5. Write `services/api/tests/inbox.test.ts` with `freshApp` and `call`: one test per AC, plus mention, self-assign and 404 cases.
