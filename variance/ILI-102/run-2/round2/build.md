# ILI-102 build, second round

Branch: `factory-run-ili-102`
Commit: `c5e266d` (unchanged: this round changed no code)

## Result

**The last round's failure is not fixed.** `fast-tests` fails on one test, `factory/tests/stale.test.ts` (417 pass, 1 fail in `verify.log`). It failed again when run alone in this round. `pr-gate` and `holdout` did not run in the last round, because the gates stop at the first failure.

- `bun test ./services/sync-worker/tests`: 5 pass, 0 fail.
- `bun run check lint`: passed.
- `bun run check typecheck`: passed.

## Why the stale test fails

This corrects the guess in the first round's build notes.

1. The test builds a temporary repo from `checkpoint/00-start` and runs ILI-115 through the factory there.
2. In round 1 of that inner run, `fast-tests` and `pr-gate` pass, and the `holdout` gate fails (`.ai-sdlc/runs/ILI-115/round1/verify.log` in the temporary repo).
3. The factory then goes back to build. The test's stand-in build applies `ILI-115.patch` a second time, and `git apply` fails. That error is only a follow-on.

Why the inner ILI-115 holdout fails is **not known**. The hidden tests were not read. One guess, from a file name alone: one of them is a browser test, and this machine may lack what it needs.

The sync-worker change is not in the temporary repo, which starts from the tag. It does copy `verify/` and two config files from this tree, and this branch's three files touch neither.

## What a person needs to do

- Run `bun run holdout ILI-115` on a tree with the ILI-115 patch applied, to see why that gate fails. `bun run doctor` passes 8 of 8 here, but its output lists no browser check.
- Then rerun the ILI-102 verify stage.
- Separately: `finished/reference/ILI-115.patch` adds `tsconfig.tsbuildinfo`, which looks like a stray build file.

## Note on hidden tests

Running `stale.test.ts` runs the ILI-115 holdout gate inside its temporary repo. I ran it once before I knew that. I saw only its pass or fail line, never the tests. I did not run it again.

## Change (from round 1)

- `services/sync-worker/src/outbox.ts`: `claimRow` is one `UPDATE` that matches `id`, `status = 'pending'` and `attempts`.
- `services/sync-worker/src/worker.ts`: a row that is not claimed is skipped.
- `services/sync-worker/CLAUDE.md`: a worker must claim a row before it sends it.

## For review

- The change is high risk, so it needs two reviews.
- Against the verify base (`976c906`), the diff also drops the `next_attempt_at <= now` match from `claimRow`. This looks safe: every reschedule raises `attempts`, which the claim still matches.
- No test covers that `attempts` match. A test for an old list of a rescheduled row is worth adding.
- A row left in `sending` by a crash is not recovered (spec non-goal).
- `bun run holdout ILI-102` was not run. The build stage may not run it.

## Assumptions

- The stale test is outside this ticket: the plan names no file involved, so nothing there was changed.
- The spec's assumptions still hold.
