VERDICT: blocking

## Summary
The ticket asks for a conditional claim so two workers cannot both take one outbox row. The diff does not add one, because the base already had `claimRow`, which was a stricter claim. The diff replaces it with a weaker `markSending`. That brings back a double-delivery path and a retry that does not wait.

## Blocking
- `services/sync-worker/src/outbox.ts:41` (`markSending`) only checks `status = 'pending'`. The removed `claimRow` also checked `attempts = ?` and `next_attempt_at <= ?`. Those two checks are what stop a worker acting on a stale snapshot from `dueRows`.
  - Worker B reads up to 50 due rows. Worker A then claims row R, its delivery fails, and `scheduleRetry` puts R back to `pending` with a later `next_attempt_at`.
  - When B reaches R in its old list, `markSending` succeeds, because R is `pending` again. B delivers R a second time before its retry time. This breaks AC-1 (exactly once) and the "retried later" part of AC-2.
  - Restore the `attempts` and `next_attempt_at` guards. They need the row and `now`, as `claimRow` took them.
  - I read this from the code and did not run it.
- `services/sync-worker/tests/two-workers.test.ts` was not changed, and the existing tests do not cover this case. In both tests, `dueRows` and the claim run with no await between them, so worker 2 never holds a stale list. Both tests would also have passed with `claimRow`, so nothing here fails without the change. A test is needed where one worker's row list goes stale. For example, call `dueRows` on connection B, run A's claim and failed delivery, then try B's claim and expect `false`.
- `services/sync-worker/CLAUDE.md:20` now documents `markSending` as the whole claim rule. Change it back once the guards are restored.

## Notes
- The diff removes `claimRow` and its exported name. I found no other callers in the repo, but the ticket does not ask for the rename.
- `evidence.json` says the gates are GREEN, but they ran the existing tests. They could not see this race.

## Assumptions
- I treated the base's `claimRow` as the intended behaviour. The ticket does not say why it should be weakened.
- I did not read `holdout/`, as the repo rules require.

VERDICT: blocking
