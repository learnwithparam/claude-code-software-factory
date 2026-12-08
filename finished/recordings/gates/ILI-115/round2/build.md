# ILI-115 build (round 2)

## Done
- No code change this round. The cause of the red holdout gate is not known, so I changed nothing.
- API: `GET/POST /api/views` (201, 400 on bad name or filter, per-member listing), migration `ILI-115-views.sql`, `NewView`/`View` in `packages/schema`, `views.ts`, `routes/views.ts`.
- Web: `CommandPalette.tsx` opened with Cmd/Ctrl+K from `App.tsx`; Escape closes it. A view opens `#/board?filter=<json>`.
- Tests first: `services/api/tests/views.test.ts`, `e2e/specs/palette.spec.ts`.

## Why the last round failed
- `evidence.json` says only `failed: holdout`. It has no test name or output.
- I may not read `holdout/` or run it, so I could not see which hidden check failed.
- I checked the migration: `applyMigrations` in `db.ts` runs every `.sql` file in name order, so the `views` table exists at startup.

## Checks
- Not re-run this round, as no code changed. Last round: lint ok, typecheck ok, api tests pass.
- `bun run e2e` is NOT verified: no Chromium in this sandbox. AC-2 and AC-3 are unproven.

## Assumptions
- The spec assumption says POST replies with `created_at`. The code replies `createdAt`, as the api rule and every other resource do. If the holdout reads `created_at`, this is the likely mismatch. A person should say which name is right. I did not guess.
- Other assumptions are as in the spec: name 1 to 80 chars after trim, duplicate names allowed, at most 10 issues on an empty query.
- The palette is a `role="dialog"` named "Command palette" with an `<input type="search">`. The holdout commit mentions finding the search as a searchbox or a textbox, which this matches.
- Needs a person: the failing holdout output, to learn what it checks.
