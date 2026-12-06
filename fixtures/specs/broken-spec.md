# Spec: ILI-105 Notification inbox

This spec is broken on purpose: AC-2 names no test, so check-spec must reject it.

## Acceptance

- AC-1: GET /api/inbox returns the member's notifications, newest first. Test: services/api/tests/inbox.test.ts
- AC-2: POST /api/inbox/:id/read sets readAt
- AC-3: Assigning an issue creates an assigned notification. Test: services/api/tests/inbox.test.ts
- AC-4: A member never sees another member's notifications. Test: services/api/tests/inbox.test.ts

## Non-goals

- No email or push notifications

## Assumptions

- A notification belongs to exactly one member
