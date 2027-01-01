# ILI-107 build

Branch `factory-run-ili-107r`, commit `f0e73eb`.

## Changed

- `services/api/src/csv.ts` (new): header, rows and escaping.
- `services/api/src/routes/issues.ts`: `GET /api/issues/export.csv`, before `/:id`.
- `services/api/tests/api.test.ts`: 8 tests for AC-1 to AC-4. All 8 failed on an assertion before the code was written.
- `apps/web/src/api.ts`: `fetchIssuesCsv`. The shared request code moved into `send`.
- `apps/web/src/pages/Board.tsx`: the "Export CSV" button and its error message.
- `e2e/specs/board.spec.ts`: one browser test for the download.

## Checks

| Command | Result |
| --- | --- |
| `bun run check lint` | passed |
| `bun run check typecheck` | passed |
| `bun test ./services/api` | 30 passed, 0 failed |
| `bun run check e2e` | **failed: no browser tests ran** |

The e2e step stopped while installing Chromium. The session's network settings block `cdn.playwright.dev` (HTTP 403).
The step type checks the specs before that install, and it got past that point.
So the Export CSV button and its browser test have **not been run in a browser**, at either width.
Run `bun run e2e` where Chromium can be installed.

## Assumptions

- The spec's assumptions were followed as written.
- The plan says `bun run e2e`. That command is not on the allow list, so `bun run check e2e` was used.
- The button has no new styles, because the plan names no change to `styles.css`. Its look and placement at 375 wide are unchecked.

## Not checked

- The stop gate's fast tests are still red: 425 passed, 1 failed, in `factory/tests/stale.test.ts`, where `finished/reference/ILI-115.patch` does not apply. This is **not fixed**.
  - The spec stage recorded the same single failure before any code change (417 passed, 1 failed). The 8 extra passes are this ticket's tests.
  - The test applies the patch to a copy of the tag `checkpoint/00-start` (`exportTree` in `scripts/tree-copy.ts`), so this commit's edit to `api.ts` is not in that copy.
  - The cause is not known. The fix would be in `factory/` or `finished/`, which the plan does not name, so a person needs to look at it.
- The untracked files `f1.log` and `f2.log` were there before the build. They were left alone and are not in the commit.
