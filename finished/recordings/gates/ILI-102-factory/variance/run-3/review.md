# Review of ILI-102

## Problems

1. **`services/sync-worker/tests/stale-row.test.ts:36` has no change under it that it could fail without.** The only edit to `services/sync-worker/src/worker.ts` is a comment, at line 22 of the current file. The `evidence.json` file list doesn't include `services/sync-worker/src/outbox.ts`. So `claimRow`, with its `status = 'pending' AND attempts = ? AND next_attempt_at <= ?` guard, was already in the base. I expect the new test to pass on the base commit. That breaks the rule in `.claude/rules/tests.md`: "A bug fix comes with a test that failed before the fix". It also breaks the review check that each acceptance line has a test that would fail without the change. I did not run it. This follows from the diff and the file list.

2. **No acceptance line is shown to be fixed by this diff.** The tests for AC-1 and AC-2 are `services/sync-worker/tests/two-workers.test.ts:34` and `:52`, and neither is in the diff. If they pass at the base, ILI-102 was already fixed before this run. If they fail at the base, the fix is missing from this diff. The GREEN gates in `evidence.json` can't tell these two cases apart.

## Notes

- `services/sync-worker/tests/stale-row.test.ts` only exercises the `attempts = ?` guard in `claimRow`. That is a useful extra case, but it is not part of either acceptance line.
- A worker that crashes after `claimRow` leaves its row in `sending` forever. `dueRows` only reads `pending` rows, so the row is never retried. This was there before the change and the ticket doesn't cover it. I suggest a follow-up ticket.
- The comment at `services/sync-worker/src/worker.ts:22` is accurate but changes no behaviour.
- `services/sync-worker/CLAUDE.md` says the whole worker is high risk and needs two reviews. This review counts as one.

## Assumptions

- I assumed the base commit `f4384182` already contains the current `claimRow` in `outbox.ts`. I did not run any git or test commands, so this is inferred only from the diff and the `evidence.json` file list.
- I treated `two-workers.test.ts` as existing at the base, since the diff doesn't add it.

VERDICT: blocking
