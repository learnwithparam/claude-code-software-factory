# ILI-105 scenarios, written by the product owner

These are the cases that prove the inbox works for a member. The builder never sees this folder.
`inbox.test.ts` next to this file has one test named after each scenario heading, and the verify stage runs it.
`bun run check` fails when a heading has no test of the same name.

## AC-1: the inbox lists the member's notifications, newest first

- Given bob was assigned ACME-1 at 9:00 and ACME-4 at 10:00
- When bob opens his inbox
- Then ACME-4 comes before ACME-1

## AC-2: POST /api/inbox/:id/read sets readAt

- Given bob has an unread notification
- When bob marks it read
- Then it has a read time, and stays in his inbox

## AC-3: assigning an issue creates an assigned notification for the assignee

- Given ACME-1 has no assignee
- When alice assigns ACME-1 to bob
- Then bob has exactly one assigned notification for ACME-1, and it is unread

## AC-4: a member never sees another member's notifications

- Given bob has a notification
- When alice opens her inbox, or carol from another workspace opens hers
- Then neither of them sees it
- And when alice tries to mark bob's notification read, she gets not found
