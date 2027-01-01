# ILI-107 build

Branch `factory-run-ili-107r`, commit `f56aa36`.

## Changed

- `services/api/src/csv.ts` (new): turns issues and member names into CSV.
- `services/api/src/routes/issues.ts`: adds `GET /export.csv`, with the same filtering as the list.
- `services/api/tests/export.test.ts` (new): 23 tests for AC-1 to AC-4.
- `apps/web/src/api.ts`, `pages/Board.tsx`, `styles.css`: the "Download CSV" button.
- `e2e/specs/board.spec.ts`: 3 browser tests (all issues, assigned to me, a refused download).

## Checks

| Check | Result |
| --- | --- |
| New api tests before the code | 22 failed on assertions. The 401 test already passed. |
| `bun test ./services/api/tests/` | 45 pass, 0 fail |
| `bun run check lint`, `typecheck`, `readable`, `plain-english` | pass |
| `bun test` | 440 pass, 1 fail |
| `bun run check e2e` | did not run |

## Not verified

- **No browser test has run.** The network policy refused `cdn.playwright.dev` (HTTP 403), so Chromium could not be downloaded.
- The 3 new browser tests were never seen to fail or pass.
- The button has not been looked at, at 1440 or 375 wide.
- To finish: run `bun run e2e` on a machine that has the Playwright browser.

## Known failure

- `factory/tests/stale.test.ts` fails because `finished/reference/ILI-115.patch` does not apply.
  The spec records this failure from before the change. The counts match: 417 passes then, plus the 23 new tests.
- This ticket's commit cannot cause it. The test applies the patch to an export of the ref `checkpoint/00-start`, not to this branch.
- The stop gate fails on this test. It was not fixed here: the plan names neither the patch nor the ref.
- A person needs to check that ref against the patch. "Already exists" errors suggest the ref already holds ILI-115's files; this is not confirmed.

## Assumptions

- All the assumptions in `spec.md` are taken as written.
- The download function takes an optional assignee id and builds the filter itself. This avoids a new type in `apps/web/src/schema.ts`, which the plan does not name.
- A failed download shows "Could not download the CSV:" and the api's own words. Changing the scope clears it.

## Left alone

- `f1.log` and `f2.log` were untracked before this work and are not in the commit.
