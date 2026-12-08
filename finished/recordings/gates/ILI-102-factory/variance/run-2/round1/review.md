# Review of ILI-102

## Findings

1. **`services/sync-worker/src/outbox.ts:40-46` — the change removes a guard and adds no fix.**
   - The base `claimRow` already claimed a row in one atomic `UPDATE`. The diff only removes the `attempts = ?` and `next_attempt_at <= ?` guards from it.
   - `drainOnce` reads its list of due rows once at the start. Say worker B holds a stale list and worker A has since tried a row, failed, and put it back to `pending` through `scheduleRetry`. The old guard made B's claim fail. The new `claimRow` lets B claim that row, and it sends it again before its retry time.
   - That breaks AC-1, because the customer gets a second delivery. It also breaks AC-2 and the rule in `services/sync-worker/CLAUDE.md` that a failed send waits for a later time.
   - This is a regression. The new code is weaker than the code it replaced.

2. **`services/sync-worker/src/worker.ts:22` — the call site follows the weaker signature.** `claimRow(db, row.id)` no longer passes `row` and `now`, so the guard can't come back without changing this line too.

3. **Tests: the acceptance lines have no test that fails without the change.**
   - The diff touches no test file. `services/sync-worker/tests/two-workers.test.ts` already exists and was not changed.
   - The base `claimRow` was already atomic, so those tests probably pass on the base too. I did not run them. The tests do not prove the change fixes anything.
   - Neither test covers the stale-list case from finding 1. Both workers read their lists before any `await`, so the second worker's claim fails only because the row is already `sending`. A test that reschedules a row between worker B's read and its claim would fail on this change and pass on the base.
   - `.claude/rules/tests.md` says a bug fix comes with a test that failed before the fix.

4. **The change doesn't match the ticket.** The ticket describes a read-then-mark race in two steps. The base code does not have that race. Either the ticket text is out of date, or the real fault is elsewhere. The diff does not say which.

## Not found

- No test was weakened or deleted.
- No secret was added, no schema bypass, and no route without a role check.
- The diff stays inside `services/sync-worker/src`.

## Assumptions

- I assumed `change.diff` (`8749320..934406b`) is the whole change. `evidence.json` lists the same two files.
- I assumed the green gates only show that the existing tests pass. They do not show that the change fixes the ticket.
- The sync worker is high risk, so this change needs a second review. I am not giving that review.

## Small notes

- The new comment on `claimRow` no longer mentions the retry-time rule.
- `factory-a.log` and `factory-b.log` are untracked files in the repo root. They should not be committed.

VERDICT: blocking
