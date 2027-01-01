# ILI-102: Webhook delivered twice when two sync-workers run

## Acceptance

- AC-1: Two workers draining one outbox deliver each event exactly once Test: services/sync-worker/tests/two-workers.test.ts
- AC-2: A failed delivery is retried later, not dropped Test: services/sync-worker/tests/two-workers.test.ts

## Non-goals

- No reclaiming of rows left in `sending` by a crashed or killed worker.
- No exactly-once guarantee across a crash between the POST and `markSent`.
- No claim token, new column, schema change or migration.
- No change to `deliver.ts`, `main.ts`, `backoff.ts` or `services/api`.
- No change to batch size, retry delays or a retry limit.

## Assumptions

- Q: How should a worker claim a row? A: One `UPDATE ... SET status = 'sending' WHERE id = ? AND status = 'pending' AND next_attempt_at <= ? RETURNING *`. No row back means skip it.
- The claim checks `next_attempt_at` too, so a worker with an older list does not resend a row another worker has just put back for later.
- The worker delivers the row the claim returns, not the one from its list, so `attempts` is current.
- Q: Claim one row or the whole batch? A: One row, just before its send. A stopped worker then leaves fewer rows in `sending`.
- Q: Reclaim a crashed worker's `sending` rows? A: Not in this ticket. This is a known gap: such a row is never sent again. AC-2 is read as covering a send that fails, not a worker that dies.
- Q: Is at-least-once acceptable after a crash mid-send? A: Yes, for this ticket. "Exactly once" in AC-1 means two running workers with no crash.
- The tests in `two-workers.test.ts` already exist and stay unchanged.
- Nothing is fixed or committed yet, although the stop hook asked for a fix three times. This run is the spec stage and changes no file.
- The hook's test run shows the AC-1 test failing before the fix: 5 sends for 3 events. The build stage has to make it pass.
- That run had one other failure, in `factory/tests/stale.test.ts`, with `tsconfig.tsbuildinfo: already exists in working directory`. Its cause was not checked. It is outside this ticket, and a person should look at it if it persists.
- The whole worker is high risk, so the change needs two reviews. No person answered these questions, so reviewers should check each choice.

## Plan

1. Run `bun test ./services/sync-worker/tests/two-workers.test.ts` and confirm the AC-1 test fails.
2. In `services/sync-worker/src/outbox.ts`, replace `markSending` with a claim function that runs the conditional update and returns the claimed row or nothing.
3. In `services/sync-worker/src/worker.ts`, claim each due row, skip it if the claim returns nothing, and use the claimed row for delivery and retry. A skipped row counts as neither sent nor failed.
4. Run `bun test ./services/sync-worker/tests/two-workers.test.ts` and `bun test ./services/sync-worker/tests/worker.test.ts`.
5. Run `bun run check lint` and `bun run check typecheck`, then commit on this branch.
