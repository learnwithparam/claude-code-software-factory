# ILI-102: Webhook delivered twice when two sync-workers run

## Acceptance

- AC-1: Two workers draining one outbox deliver each event exactly once. Test: services/sync-worker/tests/two-workers.test.ts
- AC-2: A failed delivery is retried later, not dropped. Test: services/sync-worker/tests/two-workers.test.ts

## Non-goals

- No crash recovery. A row left in `sending` by a worker that dies is not re-queued.
- No change to `services/api/src/outbox.ts`, webhook signing, `deliver.ts` or `backoff.ts`.
- No new tables, columns, queues or locks outside SQLite.
- No change to the retry delay or to the batch size.
- No edit to the existing tests in `two-workers.test.ts` or `worker.test.ts`, and no use of `holdout/`.
- This spec stage changes no code. The AC-1 test fails now because the bug is still there, and the build stage fixes it.

## Assumptions

- Q: How is a claim made atomic? Suggested: `UPDATE outbox SET status = 'sending' WHERE id = ? AND status = 'pending'`, then check the changed-row count. A worker sends the row only if the count is 1. The builder may use a `BEGIN IMMEDIATE` transaction around the read and the mark instead, if that is simpler.
- Q: Must stuck `sending` rows be re-queued? Suggested: no. AC-2 covers failed deliveries only, which already go back to `pending` through `scheduleRetry`.
- Q: What does "exactly once" mean? Suggested: no row is claimed by two workers, so it is sent at most once per claim. A crash during a send is out of scope.
- Q: Do the existing tests count as the spec? Suggested: yes, and they stay unchanged. The AC-1 test already fails before the fix. The stop gate showed 5 sends for 3 events, so no new test is needed.
- Q: Does the fix stay in `services/sync-worker`? Suggested: yes. The files are `src/outbox.ts` and `src/worker.ts`. This area is high risk, so the change needs two reviews.
- Q: What happens to a row another worker claimed first? Suggested: the worker skips it silently. It counts it as neither sent nor failed.

## Plan

1. In `src/outbox.ts`, make `markSending` a claim. It returns true only when it changed one `pending` row to `sending`.
2. In `src/worker.ts`, skip a row when the claim returns false. Keep the retry path for failed sends.
3. Run `bun test ./services/sync-worker/tests/two-workers.test.ts` and check that both tests pass.
4. Run `bun run check lint`, `bun run check typecheck` and `bun test ./services/sync-worker`.
5. Request two reviews, because the worker is high risk in `.ai-sdlc/governance.json`.
