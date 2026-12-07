# Build of ILI-102

## Changes

- `services/sync-worker/src/outbox.ts`: `claimRow(db, row, now)` claims a row in one atomic UPDATE. It needs `status = 'pending'`, `attempts = row.attempts` and `next_attempt_at <= now`. This restores the guards the last round removed, so a worker with a stale list cannot resend a row that another worker already retried for a later time.
- `services/sync-worker/src/worker.ts`: `drainOnce` calls `claimRow(db, row, now)` and skips the row when it returns false.
- `services/sync-worker/tests/stale-claim.test.ts` (new): worker B reads its list, worker A claims the row, fails it and calls `scheduleRetry`, then B's claim must return false. An unguarded claim would return true, so the test fails on the last round's code.

## Checks

- `bun test ./services/sync-worker`: 6 pass.
- `bun run check lint`: ok.
- `bun run check typecheck`: ok.

## Assumptions

- The base commit (8749320) has the two-step `markSending` race the ticket describes. The review text says the base was already atomic, which does not match. I assumed the review read a different base.
- `two-workers.test.ts` was not changed, as the spec requires. The new test is in a separate file.
- I did not run `bun run holdout` and did not read `holdout/`. The verify stage runs it.
- `factory-a.log` and `factory-b.log` are untracked and not committed.
- Crash recovery for rows stuck in `sending` stays out of scope, as the spec says.
