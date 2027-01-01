# ILI-115 build

Branch `factory-run-ili-115`, commits `b41648f` and `684705a`. This round changed no code and made no commit.

**Still not green.** The last verify run failed `fast-tests` on one test, `factory/tests/stale.test.ts`, and nothing in this ticket's code can fix it. The browser tests also cannot run here, so AC-2 and AC-3 are unproven.

## Why verify failed

I ran `bun test ./factory/tests/stale.test.ts` again and read the temporary repo it left.

1. The test builds a fresh repo from `checkpoint/00-start` and applies `finished/reference/ILI-115.patch`. The first apply works.
2. In that repo, `fast-tests` and `pr-gate` pass, then the **`holdout` gate fails** for ILI-115 (`HOLDOUT ILI-115 status=FAIL`).
3. The factory then runs build again. The test's fake build applies the same patch a second time, which gives the "already exists" and "patch does not apply" errors.

So the printed error hides the real failure. My last report guessed that the start tag was out of date. That was wrong: the tag has neither `Palette.tsx` nor `routes/views.ts`.

The temporary repo holds none of this branch's code. It takes `verify/`, `gates.json` and `governance.json` from this checkout, and this branch changes none of them.

I do not know why the holdout fails, and I did not read it. A guess, not checked: it needs a browser, which this machine cannot download. If so, this branch's own holdout gate will also fail here once `fast-tests` passes.

Running the stale test runs that holdout gate inside its temporary repo. I saw only the status line.

## Checks this round

| Check | Result |
| --- | --- |
| `bun run check lint` | pass |
| `bun run check typecheck` | pass |
| `bun test ./services/api ./packages/schema` | 30 pass |
| `bun test ./factory/tests/stale.test.ts` | **FAIL**, as above |
| `bun run check e2e` | **FAIL**: `cdn.playwright.dev` is blocked with HTTP 403 |

## For a person

1. **Find out why the ILI-115 holdout rejects the reference patch.** Run the stale test, then `holdout` for ILI-115, on a machine with the Playwright browser. If it passes there, this failure comes from the environment. If it still fails, the reference patch or the holdout needs fixing.
2. **Run `bun run e2e`.** `e2e/specs/palette.spec.ts` has never run, so the web code is only linted and type checked.
3. **Review the migration.** `services/api/src/migrations/**` is high risk, so it needs 2 approvals.

Running build again on this machine will not change the result.

## Built

- `POST /api/views` and `GET /api/views`, scoped to the signed-in member, with the `views` table in `002_views.sql`.
- The Cmd+K or Ctrl+K palette (`apps/web/src/parts/CommandPalette.tsx`).
- `#/board?view=<id>` shows the view's name and its issues, or says the view was not found.

`views.test.ts` failed on assertions (404) before the code was written.

## Assumptions

- The spec's assumptions are followed as written. The first one matters most: there is no save button on the page.
- The view name is trimmed before it is checked and stored.
- `GET /api/views` returns the oldest view first.
- The palette shows views first, then every issue of the workspace.
- Pressing Cmd+K again closes the palette.
- The 401 check shares a test with a signed-in save. Alone it would have passed before the code existed.
- The stale test and the factory code are outside the files the plan names, so I did not change them.

## Left alone

`f1.log` and `f2.log` are untracked, were there before the first build and are not committed.
