# ILI-115 build

## Done
- API: `GET/POST /api/views` (201, 400 on bad name or filter, per-member listing), migration `ILI-115-views.sql`, `NewView`/`View` in `packages/schema`, `views.ts`, `routes/views.ts`, wired in `app.ts` and `routes.ts`.
- Web: `CommandPalette.tsx` opened with Cmd/Ctrl+K from `App.tsx`; Escape closes it. Views and issues are filtered on the client. A view opens `#/board?filter=<json>` and the Board passes that filter to GET /api/issues.
- Tests first: `services/api/tests/views.test.ts` (5 pass), `e2e/specs/palette.spec.ts`.

## Checks
- lint ok, typecheck ok, `bun test ./services/api ./packages/schema` 27 pass.
- `bun run e2e` NOT verified: Chromium is not installed in this sandbox (every spec, old ones too, fails at browser launch). AC-2 and AC-3 are unproven until it runs where a browser exists.

## Assumptions
- Followed the spec assumptions. Name is 1 to 80 chars after trim; duplicate names allowed; empty query shows at most 10 issues.
- Applying a view uses the existing `?filter=` on GET /api/issues, so the api evaluates it (no filter code copied into the web app).
- The palette is a `role="dialog"` named "Command palette" with a search input.
- The e2e spec saves its view through the api with the stored demo token. Each run adds a "Todo only" view for Alice.
- `db.ts` is untouched; the table comes from the migration, so no protected path changed except as the spec said a person should review the migration.
