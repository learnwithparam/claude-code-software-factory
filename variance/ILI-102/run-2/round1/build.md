# ILI-102 build

Branch: `factory-run-ili-102`
Commit: `c5e266d`

## Change

- `services/sync-worker/src/outbox.ts`: `claimRow` replaces `markSending`. It is one `UPDATE` that matches `id`, `status = 'pending'` and `attempts`.
- `services/sync-worker/src/worker.ts`: a row that is not claimed is skipped. It counts as neither sent nor failed.
- `services/sync-worker/CLAUDE.md`: a worker must claim a row before it sends it.

## Results

- Before the fix, `bun test ./services/sync-worker/tests/two-workers.test.ts`: AC-1 failed (expected 3 sends, got 5). AC-2 passed.
- After the fix, `bun test ./services/sync-worker/tests`: 5 pass, 0 fail.
- `bun run check lint`: passed.
- `bun run check typecheck`: passed.

## Not done

- Plan step 6, `bun run holdout ILI-102`, was not run. The build stage is not allowed to run the hidden tests.
- Full `bun run check` was not run. The verify stage runs it.

## For review

- The change is high risk, so it needs two reviews.
- The AC-2 test passed before the fix, so it guards against a regression and does not reproduce a fault.
- No test covers the `attempts` match: a worker holding an old list after another worker failed and rescheduled the row. A test for it is worth adding.
- A row left in `sending` by a crash is not recovered (spec non-goal). It needs a follow-up ticket.
- **The stop gate is still red: 417 pass, 1 fail.** The failure is in `factory/tests/stale.test.ts`, where `git apply` of `finished/reference/ILI-115.patch` does not apply. It needs a person.
  - The spec recorded this failure before any code changed, so this build did not cause it.
  - The test builds its repo from the tag `checkpoint/00-start`, so the sync-worker change is not in it.
  - Likely cause, not confirmed: the build stage runs a second time on an already patched tree. The errors say files in the patch already exist, and the trace goes through the factory's stage runner.
  - It was not fixed, because the plan does not name any file involved.

## Assumptions

- The spec's assumptions were followed as written.
- The existing `two-workers.test.ts` is the test for both acceptance lines, so no test was added or changed.
- `factory-a.log` and `factory-b.log` were untracked before this build. They were left alone and not committed.
