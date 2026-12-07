# ILI-102: Webhook delivered twice when two sync-workers run

## Acceptance

- AC-1: Two workers draining one outbox deliver each event exactly once. Test: services/sync-worker/tests/two-workers.test.ts
- AC-2: A failed delivery is retried later, not dropped. Test: services/sync-worker/tests/two-workers.test.ts

## Non-goals

- No recovery for rows stuck in `sending` after a worker crash. That needs a follow-up ticket.
- No fix for the window where the webhook answers but the worker dies before `markSent`. That can still resend.
- No change to `services/api/src/outbox.ts`, `deliver.ts`, `backoff.ts` or `packages/schema`.
- No use of the `failed` status. The worker never writes it.
- No edit to `two-workers.test.ts` or to anything in `holdout/`.
- No code change in the spec stage. The fix belongs to the build stage.

## Assumptions

- Q: What does "exactly once" cover? A: No duplicate send between workers on one SQLite file. Crash windows are out of scope.
- Q: How does a worker claim a row? A: One `UPDATE ... SET status='sending' WHERE id=? AND status='pending'`. The worker sends only if that update changed one row, which `.run().changes` reports. This replaces the separate `markSending` call.
- Q: Does the claim need a transaction or a lock? A: No. A single UPDATE statement is atomic in SQLite. A locked database may need a busy timeout, and the build should check this.
- Q: Should a worker skip a row another worker claimed? A: Yes. It moves on without counting the row as sent or failed.
- Q: Is `dueRows` still the way to find candidates? A: Yes. It stays a plain read. Only the claim is atomic.
- Q: Does AC-1 already fail before the fix? A: Yes. The fast-test gate ran the two-workers test on unchanged code. AC-1 failed with 5 sends where 3 were expected, which is the double delivery. This is the red state a bug fix needs. The other 407 tests passed. The build stage must make it green by changing the code, not the test.
- Q: Does AC-2 need new code? A: No. `scheduleRetry` already returns the row to `pending` with a later time. The test guards that this still holds once rows are claimed.
- Q: Risk tier? A: High, per triage. The whole worker needs two reviews.

## Plan

1. Start from the known red state: AC-1 fails with 5 sends where 3 were expected. Rerun `bun test ./services/sync-worker/tests/two-workers.test.ts` to confirm.
2. In `outbox.ts`, change `markSending` into `claimRow(db, id): boolean`. It does the compare-and-set UPDATE and returns whether it changed a row.
3. In `worker.ts`, call `claimRow` in `drainOnce`. If it returns false, `continue` without delivering.
4. Run the two-workers test and `services/sync-worker/tests/worker.test.ts`. Both must pass.
5. Run `bun run check lint` and `bun run check typecheck`.
6. Run `bun run holdout ILI-102`. Do not read the `holdout/` files.
