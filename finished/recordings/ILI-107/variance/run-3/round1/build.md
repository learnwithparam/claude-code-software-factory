# ILI-107 build

Added `GET /api/issues/export.csv`. It is registered before `/:id`.

## Changes

- `services/api/src/csv.ts` (new): `escapeField` and `buildCsv`, RFC 4180, CRLF row ends.
- `services/api/src/issues.ts`: `memberNames` maps member id to name within one workspace.
- `services/api/src/routes/issues.ts`: the export route. It reuses `parseFilter` and `matches`, and queries only the caller's workspace.
- `services/api/tests/api.test.ts`: four tests, one per AC. Each failed before the code.

## Checks

- `bun test ./services/api`: 26 pass.
- `bun run check lint`: ok.
- `bun run check typecheck`: ok.

## Assumptions

All taken from the spec's Assumptions, unchanged:

- The filter is the `?filter=` JSON of `GET /api/issues`. Bad JSON gets the 400 JSON error.
- An unassigned issue, or an assignee with no member row, gets an empty cell. An empty estimate gets an empty cell.
- No matches gives the header row only. Response headers are `text/csv; charset=utf-8` and an `attachment` disposition. No BOM.
- Formula injection is not handled (non-goal).
- The tests read the raw response with `app.request`, because `call` parses JSON.
