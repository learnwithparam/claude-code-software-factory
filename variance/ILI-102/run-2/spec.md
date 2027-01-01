# ILI-102: Webhook delivered twice when two sync-workers run

## Acceptance

- AC-1: Two workers draining one outbox deliver each event exactly once Test: services/sync-worker/tests/two-workers.test.ts
- AC-2: A failed delivery is retried later, not dropped Test: services/sync-worker/tests/two-workers.test.ts

## Non-goals

- No recovery of a row left in `sending` because a worker crashed or was killed mid-send.
- No schema change and no change to `services/api`.
- No change to retry delays, batch size, polling, signing or HTTP delivery.
- No deduplication on the receiver side.

## Assumptions

- Q: What does "exactly once" cover? Suggested: two live workers never both send the same attempt. It does not cover crashes.
- Q: What happens to a row stuck in `sending` after a crash? Suggested: leave it for an operator and handle recovery in a follow-up ticket. Until then, that event can go undelivered or unmarked.
- Q: Is receiver-side dedupe on `event_id` enough instead? Suggested: no. The worker must claim the row before it sends.
- Q: How should a worker claim a row? Suggested: one `UPDATE` to `sending` that matches `id`, `status = 'pending'` and the `attempts` value it read. Send only if one row changed.
- The `attempts` match stops a worker with an old list from resending a row that another worker has already failed and rescheduled.
- The existing `busy_timeout` of 5000 ms in `openDb` is enough for two workers writing to one database.
- The tests in `two-workers.test.ts` already cover both lines and stay unchanged.
- The stop gate was still failing on its third block, with 416 tests passing and 2 failing. This is not fixed: the spec stage only plans and changes no files.
- One failure is the AC-1 test in `two-workers.test.ts` (5 sends for 3 events), which is this ticket's bug. The build stage must fix it.
- The other is in `factory/tests/stale.test.ts` (`tsconfig.tsbuildinfo: already exists in working directory`). A person should check it; its cause is unknown and it is outside this plan.

## Plan

1. Run `bun test ./services/sync-worker/tests/two-workers.test.ts` and confirm it fails before the fix.
2. In `services/sync-worker/src/outbox.ts`, replace `markSending` with a claim function that does the conditional `UPDATE` and returns whether this worker won the row.
3. In `services/sync-worker/src/worker.ts`, skip a row when the claim fails, so it counts as neither sent nor failed.
4. In `services/sync-worker/CLAUDE.md`, add the rule that a worker must claim a row before it sends it.
5. Run the tests in `services/sync-worker/tests`, then `bun run check lint` and `bun run check typecheck`.
6. Run `bun run holdout ILI-102`. The change is high risk, so it needs two reviews.
