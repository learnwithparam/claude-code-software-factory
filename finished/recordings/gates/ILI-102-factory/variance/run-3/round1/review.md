I'm finishing the review now. I've read the ticket, the diff and both sync-worker test files.

# Review of ILI-102

## Problems

1. **`services/sync-worker/src/outbox.ts:40-46` is blocking.** The change replaces `claimRow` with a weaker `markSending`. The old claim also required `attempts = ?` and `next_attempt_at <= ?`, and the new one checks only `status = 'pending'`. A worker that read a row earlier can then claim it again after another worker has failed it and called `scheduleRetry`. The row is back to `pending`, so the stale claim succeeds. Nothing re-checks the retry time, so the webhook is sent twice, or sent before its backoff time. That breaks AC-1 for the failure path, and it breaks AC-2's rule that a failed send is retried later.

2. **`services/sync-worker/src/worker.ts:22` is blocking.** The caller now passes only `row.id` and no longer passes the `attempts` and `now` values that made the claim safe. This is the other half of problem 1.

3. **There are no tests in the diff, and no test fails without the change.**
   - `tests/two-workers.test.ts` already exists. In both of its tests, each `drainOnce` runs `dueRows` synchronously, before the first `await` on delivery. The second worker therefore sees the row as `sending` and never holds a stale row.
   - Because of that, the tests pass with either claim, and they don't catch the regression in problem 1.
   - `.claude/rules/tests.md` requires a bug fix to come with a test that failed before the fix. No test here covers a stale row, such as one read before another worker's failed attempt and claimed afterwards.

4. **The diff doesn't match the ticket's description.** The ticket says rows are read as `pending` and then marked `sending` in a second step. The old `claimRow` was already a single guarded update, so this change is a rename that removes protection. I don't see what it fixes.

## Notes

- `outbox.ts` and `worker.ts` are in a high-risk area, and `services/sync-worker/CLAUDE.md` says a change needs two reviews. The evidence shows one gate run and no second review.
- Nothing was found about secrets, schema bypass or role checks. The diff doesn't touch them.
- No test was deleted or weakened in the diff.

## Assumptions

- I judged the `holdout` result (GREEN in `evidence.json`) only by that summary line. I did not read `holdout/`, and the hook blocked it.
- I assumed the tree matches the post-change state, because `claimRow` has no other users under `services/`.
- I assumed the stale-row race can happen in real use, because two worker processes each read their batch and then deliver slowly, one row at a time.

VERDICT: blocking
