# Review of ILI-102

## Problems

1. **The diff does not change behaviour, so no test would fail without it.** `services/sync-worker/src/outbox.ts:43` and `:52` are the only source change. They rename `result` to `outcome` and leave the SQL as it was. The atomic `UPDATE ... WHERE id = ? AND status = 'pending' AND attempts = ? AND next_attempt_at <= ?` was already in the base. The new test `services/sync-worker/tests/stale-claim.test.ts:45` therefore passes on the base too. It checks no acceptance line in a way that fails without the change.
2. **AC-1 has no test.** Nothing runs two workers over one outbox with `drainOnce` and counts deliveries. The new test only calls `claimRow` and `scheduleRetry` by hand, so it doesn't cover the `worker.ts:22` flow.
3. **AC-2 has no test.** Nothing makes a delivery fail through `drainOnce` and then checks that the row goes back to `pending` with a later time and is sent on a later pass. The new test calls `scheduleRetry` directly, which covers the helper but not the retry path.
4. **The rename is outside the ticket.** The ticket is about double delivery and does not ask for a rename. This breaks the "stay inside the ticket" rule, and it is the only source line the factory credits as the fix.
5. **The evidence is GREEN but proves little.** Holdout and pr-gate passing is consistent with the code already being correct. Nothing shows the reported bug was reproduced and then fixed. Either the ticket was already fixed, or the real fault sits elsewhere, such as a worker that dies and leaves a row in `sending` for good, which AC-2 may cover. The diff addresses neither.

## Notes

- The new test uses a stale list across two db handles. That is a good case, but it belongs next to a real two-worker test.
- The ticket text says the claim is two steps, but the code is one statement. The ticket or the diff should say which is true.
- `worker.ts` and `outbox.ts` are high risk in `.ai-sdlc/governance.json`, so a change needs two reviews. This is one.

## Assumptions

- I assumed the base already holds the atomic claim, because the diff changes only the variable name and shows the other SQL lines as context.
- I did not run any command or test, as the run requires.

VERDICT: blocking
