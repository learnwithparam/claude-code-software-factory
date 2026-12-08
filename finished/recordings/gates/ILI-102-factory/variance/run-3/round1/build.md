# ILI-102 build

## Change

- `services/sync-worker/src/outbox.ts`: `markSending` now runs `UPDATE ... SET status = 'sending' WHERE id = ? AND status = 'pending'` and returns true only when one row changed.
- `services/sync-worker/src/worker.ts`: `drainOnce` skips a row when the claim returns false. The retry path is unchanged.

## Tests

- `bun test ./services/sync-worker/tests/two-workers.test.ts` failed before the fix (5 sends for 3 events) and passes now.
- `bun test ./services/sync-worker`: 5 pass, 0 fail.
- `bun run check lint` and `bun run check typecheck`: pass.

## Assumptions

- Used the single conditional UPDATE, not `BEGIN IMMEDIATE`. It is atomic in SQLite and needs no extra transaction.
- A row claimed by another worker is skipped silently. It counts as neither sent nor failed.
- Rows stuck in `sending` after a crash are not re-queued (non-goal).
- No test was added or changed. The existing AC-1 test already failed before the fix.
- This area is high risk, so the change needs two reviews.
