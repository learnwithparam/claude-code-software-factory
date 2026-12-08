# ILI-102: Webhook delivered twice when two sync-workers run

## Acceptance criteria

| AC | Test | Result |
|---|---|---|
| AC-1 | `services/sync-worker/tests/two-workers.test.ts` | pass |
| AC-2 | `services/sync-worker/tests/two-workers.test.ts` | pass |

## Non-goals untouched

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

## Hotspots

- `services/sync-worker/CLAUDE.md` (high)
- `services/sync-worker/src/outbox.ts` (high)
- `services/sync-worker/src/worker.ts` (high)
- `services/sync-worker/tests/stale-claim.test.ts` (high)

## Evidence

verify GREEN on 1c72c6ede8aa: test-lock, fast-tests, pr-gate, holdout
