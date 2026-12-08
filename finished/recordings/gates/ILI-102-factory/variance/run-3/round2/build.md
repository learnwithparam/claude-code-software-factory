# Build: ILI-102

## What changed

- `services/sync-worker/src/outbox.ts`: replaced the weak `markSending` claim with `claimRow(db, row, now)`. One UPDATE changes the row to `sending` only when `status = 'pending'`, `attempts` matches the row that was read, and `next_attempt_at <= now`. It returns true only when one row changed.
- `services/sync-worker/src/worker.ts`: `drainOnce` calls `claimRow(db, row, now)` and skips the row when it returns false.
- `services/sync-worker/tests/stale-row.test.ts` (new): a worker holds an old read while a second worker fails the same row. The first worker must not send it again. It failed on an assertion before the fix (2 sends, expected 1) and passes now.

## Why

The last review found the earlier claim checked only `status = 'pending'`. A stale read could claim a row after another worker had failed it and put it back to `pending`, so it was resent and ignored its backoff time. The attempts and time guards close that race.

## Checks

- `bun test ./services/sync-worker`: 6 pass.
- `bun run check lint`: ok. `bun run check typecheck`: ok.

## Assumptions

- The existing tests in `two-workers.test.ts` and `worker.test.ts` are unchanged. They pass with either claim, so a new test file covers the stale-row case, as `.claude/rules/tests.md` asks.
- No crash recovery for rows left in `sending`, as the spec says.
- The area is high risk, so this change still needs two reviews. This stage cannot run them.
