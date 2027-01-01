# ILI-107 build

Branch `factory-run-ili-107r`, commit `f56aa36`. This round changed no code and made no new commit.
**The fast-tests gate is still RED**, and the browser tests still have not run.

## Changed (commit `f56aa36`)

- `services/api/src/csv.ts` (new): turns issues and member names into CSV.
- `services/api/src/routes/issues.ts`: adds `GET /export.csv`, with the same filtering as the list.
- `services/api/tests/export.test.ts` (new): 23 tests for AC-1 to AC-4.
- `apps/web/src/api.ts`, `pages/Board.tsx`, `styles.css`: the "Download CSV" button.
- `e2e/specs/board.spec.ts`: 3 browser tests (all issues, assigned to me, a refused download).

## Checks this round

| Check | Result |
| --- | --- |
| `bun test ./services/api/tests/` | 45 pass, 0 fail |
| `bun run check lint`, `typecheck` | pass |
| `bun test ./factory/tests/stale.test.ts` | 0 pass, 1 fail |
| `bun run e2e` | all 30 fail at browser launch (Chromium build 1254 is not installed) |

The full `bun test` was not run again. `verify.log` from the last round has 440 pass, 1 fail.

## Why the gate is RED

The one failure in `verify.log` is `factory/tests/stale.test.ts`. The `git apply` error it prints is a second symptom, not the cause.

- The test builds a temporary repo from `checkpoint/00-start` and runs ILI-115 through the factory there.
- In the temporary repo's `round1/verify.log`, fast-tests and pr-gate pass, then `GATE holdout FAIL: HOLDOUT ILI-115 status=FAIL`.
- The factory then goes back to build, which applies `ILI-115.patch` a second time. That gives the "already exists" and "does not apply" errors.
- So the patch itself applied the first time. The earlier guess that the ref already holds ILI-115's files is wrong: the ref does not contain `Palette.tsx` or `views.ts`.

Why the ILI-115 holdout fails is **not known**. The build stage may not read or run `holdout/`.
One unconfirmed guess: it needs the Playwright browser that is missing here.

## For a person

1. Run `bun run holdout ILI-115` in a copy that has `ILI-115.patch` applied, or run `stale.test.ts` on a machine with the Playwright browser.
2. Run `bun run e2e` on that machine. It covers the 3 new browser tests.
3. Look at the button at 1440 and 375 wide.

Another build round on ILI-107 is unlikely to turn the gate green. The failure is in a test that does not use this branch's app code.

## Assumptions

- All the assumptions in `spec.md` are taken as written.
- The download function takes an optional assignee id and builds the filter itself. This avoids a new type in `apps/web/src/schema.ts`, which the plan does not name.
- A failed download shows "Could not download the CSV:" and the api's own words. Changing the scope clears it.
- The stale test, the ILI-115 patch and the Playwright setup are outside this ticket, so they were not changed.

## Left alone

- `f1.log` and `f2.log` are untracked, were there before this ticket's work and are not in the commit.
