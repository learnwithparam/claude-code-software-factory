# ILI-115 build

Branch `factory-run-ili-115`, commits `b41648f` and `684705a`.

**Not green.** The browser tests never ran, so AC-2 and AC-3 are unproven, and one factory test fails.

## Built

- `POST /api/views` and `GET /api/views`, scoped to the signed-in member, with the `views` table in `002_views.sql`.
- The Cmd+K or Ctrl+K palette (`apps/web/src/parts/CommandPalette.tsx`).
- `#/board?view=<id>` shows the view's name and its issues, or says the view was not found.

## Checks

| Check | Result |
| --- | --- |
| `views.test.ts` before the code | 8 fail on assertions (404) |
| `bun test ./services/api ./packages/schema` | 30 pass |
| `bun run check lint` | pass |
| `bun run check typecheck` | pass |
| `bun run check e2e` | **FAIL**: Chromium download blocked |
| `bun test ./factory/tests/stale.test.ts ./tests` | **256 pass, 1 fail** (run before the second commit, which only changes the browser spec) |

## For a person

1. **Run the browser tests.** The network blocks `cdn.playwright.dev`, with HTTP 403. `/opt/pw-browsers` holds `chromium-1243`, which is not the build Playwright asked for. `e2e/specs/palette.spec.ts` got as far as the download step, so it was never seen to fail or pass. The web code has only been linted and type checked.
2. **Fix the stale test's starting point.** `factory/tests/stale.test.ts` applies `finished/reference/ILI-115.patch` to a copy of the local tag `checkpoint/00-start`. The patch fails there because `apps/web/src/parts/Palette.tsx`, `services/api/src/routes/views.ts` and `tsconfig.tsbuildinfo` already exist. The test takes that copy with `git archive` (`scripts/tree-copy.ts`), so commits on this branch do not change it. This branch never had `Palette.tsx`, so my inference is that the tag in this clone is wrong or out of date. I did not check the tag itself and did not change it. The spec records the same test failing before any code was written.

   The stop gate ran all the fast tests on the finished branch: 425 pass, and this 1 fails.
3. **Review the migration.** `services/api/src/migrations/**` is high risk, so it needs 2 approvals.

## Assumptions

- The spec's assumptions are followed as written. The first one still matters most: there is no save button on the page.
- The view name is trimmed before it is checked and stored.
- `GET /api/views` returns the oldest view first.
- The palette shows views first, then every issue of the workspace.
- Pressing Cmd+K again closes the palette.
- The 401 check shares a test with a signed-in save. Alone it would have passed before the code existed.

## Left alone

`f1.log` and `f2.log` were untracked before this build and are not committed.
