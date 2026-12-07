# ILI-107 build

Added `GET /api/issues/export.csv` in `services/api`. It takes the same `filter` parameter as the list route and returns CSV.

## Changes

- `services/api/src/csv.ts` (new): `csvField` and `csvText`, RFC 4180 escaping, CRLF row ends.
- `services/api/src/issues.ts`: `memberNames` maps member ids to names for one workspace.
- `services/api/src/routes/issues.ts`: the export route, registered before `GET /:id`.
- `services/api/tests/api.test.ts`: four tests, one per AC.

## Checks

- `bun test ./services/api`: 26 pass.
- `bun run check lint`: ok.
- `bun run check typecheck`: ok.

## Assumptions

- All spec assumptions were followed as written.
- The tests read the export with `app.request` and `.text()`, because `call` in `helpers.ts` only parses JSON. I did not change `helpers.ts`.
- `apps/web` is untouched, as the spec's non-goals say.
