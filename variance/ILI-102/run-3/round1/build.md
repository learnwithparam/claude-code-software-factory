# ILI-102 build

Branch: `factory-run-ili-102`
Commit: `7927fdb`

## Change

- `services/sync-worker/src/outbox.ts`: `claimRow` replaces `markSending`. It is one conditional `UPDATE ... RETURNING *`.
- `services/sync-worker/src/worker.ts`: `drainOnce` claims each due row, skips it if the claim returns nothing, and delivers and retries the claimed row.

## Checks

- Before the fix, `two-workers.test.ts`: the AC-1 test failed on an assertion (expected 3 sends, got 5). The AC-2 test already passed, so it guards the retry behaviour and does not prove the fix.
- After the fix, `bun test ./services/sync-worker`: 5 pass, 0 fail.
- `bun run check lint`: passed.
- `bun run check typecheck`: passed.
- Not run here: full `bun run check`, holdout tests, and a run with two real worker processes. The tests use two connections in one process.

## Open failure (needs a person)

The stop gate ran the fast tests: 417 pass, 1 fail. **The fast tests are not green.**

- Failing: `factory/tests/stale.test.ts`, in `beforeAll`. `git apply finished/reference/ILI-115.patch` fails with "patch does not apply" and "already exists in working directory".
- The spec stage recorded a failure in the same file before this fix existed (`tsconfig.tsbuildinfo: already exists in working directory`).
- The test builds its tree from the `checkpoint/00-start` tag, and the ILI-115 patch touches no `services/sync-worker` file.
- Cause not confirmed. The errors suggest the patch was applied to a tree that already had it. The patch also includes `tsconfig.tsbuildinfo`, which looks like a build output that should not be in it.
- Not fixed: `factory/` and `finished/` are outside this ticket's plan.

## Assumptions

- The spec's assumptions are followed as written. No new choices were needed beyond them.
- No test was added or changed. `two-workers.test.ts` already covered both acceptance lines.
- A row left in `sending` by a crashed worker is still never sent again (a non-goal in the spec).

## Notes for review

- The whole worker is high risk, so this needs two reviews.
- `factory-a.log` and `factory-b.log` were untracked in the worktree before this change and are not committed.
- One repo-wide search was blocked by the holdout hook. It was repeated over `services/` only. No `holdout/` file was read.
