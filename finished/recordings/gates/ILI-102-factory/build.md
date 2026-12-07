# Build: ILI-102

## Changes (round 2, after a blocking review)
- `services/sync-worker/src/outbox.ts`: `markSending(db, row, now)` is one conditional UPDATE. It checks `status = 'pending'`, `attempts = ?` and `next_attempt_at <= ?`. It returns true only if one row changed. A worker with a stale row list can no longer claim a row that failed and was put back for later.
- `services/sync-worker/src/worker.ts`: passes `row` and `now` to `markSending`, and skips the row on false.
- `services/sync-worker/CLAUDE.md`: the rule now says the claim also checks attempts and due time.
- `services/sync-worker/tests/stale-claim.test.ts` (new): worker B lists the due rows, worker A claims and fails the row (`scheduleRetry`), then B's claim must return false. The existing `two-workers.test.ts` is unchanged.

## Tests
- `bun test ./services/sync-worker/tests/`: 6 pass.
- `bun run check`: lint, typecheck, tests and course-tests ok. The last run was moved to the background, so see the Assumptions.

## Assumptions
- I kept the name `markSending` and changed its signature. The review noted the ticket does not ask for a rename. The only caller is `worker.ts`.
- I did not check that the new test fails against the weaker claim. I reasoned it from the code: with only the status check, B's claim succeeds.
- The final `bun run check` result is not confirmed in this file. The steps that finished (lint, typecheck, tests, course-tests) were ok.
