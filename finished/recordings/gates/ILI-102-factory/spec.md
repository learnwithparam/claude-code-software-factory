I couldn't write `.ai-sdlc/runs/ILI-102/spec.md`, and I couldn't run `check-spec`. Both the Write and Bash tools were denied because this session is in don't-ask mode. I didn't try another way to write the file. The spec below has not been checked by `bun run check-spec`.

This is the spec. Your side can save it as `spec.md` if the run allows that.

## Acceptance

- AC-1: Two workers draining one outbox deliver each event exactly once. Test: services/sync-worker/tests/two-workers.test.ts
- AC-2: A failed delivery is retried later, not dropped. Test: services/sync-worker/tests/two-workers.test.ts

## Non-goals

- No recovery of rows stuck in `sending` after a worker crash.
- No exactly-once guarantee across a crash between the HTTP send and `markSent`. Delivery stays at-least-once there.
- No change to `deliver.ts`, `main.ts`, `backoff.ts` or the api.
- No edit to the existing tests to fit the code.

## Assumptions

- Q: How should a worker claim a row? A: One conditional `UPDATE ... SET status = 'sending' WHERE id = ? AND status = 'pending'` in `markSending`, which returns true only if one row changed. A transaction around select and update would also work, but this is smaller.
- Q: What does a worker do when it loses the claim? A: `drainOnce` skips the row. It counts it as neither sent nor failed.
- Q: Is `two-workers.test.ts` the spec for both ACs? A: Yes. Its first test covers AC-1 and its second covers AC-2. It must fail before the fix and pass after, unedited.
- Q: Does AC-2 need new code? A: No. `scheduleRetry` already returns a failed row to `pending` with a later time. The test guards that the claim change keeps this.
- Q: Does the claim work across two connections to one SQLite file? A: Yes, a single UPDATE is atomic in SQLite. Check by running the test.
- Risk: the sync worker is high risk in `.ai-sdlc/governance.json`, so the change needs two reviews.

## Plan

1. Run `bun test ./services/sync-worker/tests/two-workers.test.ts` and confirm AC-1 fails.
2. In `services/sync-worker/src/outbox.ts`, make `markSending` a conditional UPDATE that returns true only when it changed a row.
3. In `services/sync-worker/src/worker.ts`, skip the row when `markSending` returns false.
4. Update the comment at the top of `worker.ts` and the rules in `services/sync-worker/CLAUDE.md` if they disagree with the code.
5. Run `bun test ./services/sync-worker/tests/` and confirm both tests pass.
6. Run `bun run check`.
