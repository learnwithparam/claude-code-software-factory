Nothing in the diff breaks behaviour, leaks data or breaks a rule. I read the code and tests but did not run them, because the shell was denied in this run. The `evidence.json` file reports all four gates green.

## Findings

**Blocking:** none.

**AC-1 (each event is delivered exactly once):**
- `services/sync-worker/src/outbox.ts:43` claims a row with one conditional `UPDATE`. It checks `status='pending'`, `attempts = ?` and `next_attempt_at <= ?`, and it returns true only when one row changed.
- `services/sync-worker/src/worker.ts:23` skips any row it did not claim.
- `services/sync-worker/tests/two-workers.test.ts:34` races two connections on one database file and checks that each event is delivered once. I did not read it in the diff, because the diff leaves it untouched.
- `services/sync-worker/tests/stale-claim.test.ts:84` covers a worker holding an old row list. It would fail if the claim only checked `status`. After a failed send the row is `pending` again, so a status-only claim would succeed. The `attempts` check is what makes it return false.

**AC-2 (a failed delivery is retried later, not dropped):**
- `scheduleRetry` is unchanged. It puts the row back to `pending` with a later time and a higher attempt count.
- `two-workers.test.ts:52` checks that the failed row is `pending` with `attempts: 1`. It also checks that the row is delivered once at the later time.
- The new stale-claim test checks that the retry time is respected by a worker with an old list.

**Scope:** the diff touches only `services/sync-worker`, which is the ticket's area. No test was deleted or weakened. There is no secret, no schema bypass and no route change.

## Notes

- `evidence.json` gives `base` as `c19389c`, but the diff starts from a version that already has `claimRow`. That version is the first commit on this branch, `0acba94`. So the `claimRow` to `markSending` rename in the diff is churn inside this branch. The original code was already `markSending`. Net effect: `markSending` keeps its original name and changes its signature, and the only caller is `worker.ts`.
- A row left in `sending` by a crashed worker is never retried. This is outside the ticket, so it is worth a separate ticket.
- `services/sync-worker/CLAUDE.md` says the whole worker is high risk and needs two reviews. This is one of them.

## Assumptions

- I treated the HEAD code, not the diff's base label, as the thing to review.
- I took the existing `two-workers.test.ts` tests as the AC-1 and AC-2 coverage. I assumed they failed before the fix, since I could not run them.

VERDICT: clean
