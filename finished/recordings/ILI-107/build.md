# ILI-107 build

Added `GET /api/issues/export.csv`. One test per AC in `services/api/tests/issues-export.test.ts`; each failed on an assertion (404) first, and all 4 pass now.

## Changes

- `services/api/src/csv.ts`: `escapeCell` and `buildCsv` (RFC 4180, CRLF rows).
- `services/api/src/issues.ts`: `listIssuesWithAssigneeName` (left join on members, scoped by workspace id).
- `services/api/src/routes/issues.ts`: `GET /export.csv` before `/:id`, with the text/csv and attachment headers.

## Checks

- `10-lint` and `11-typecheck` pass.
- `bun test ./services/api/tests`: 26 pass.
- The full `bun run check` did not finish. The `20-tests` step ran past 10 minutes with no output, twice, while other builders ran on the same machine. I stopped it. Steps after 11 were not run.

## Assumptions

- `parseFilter` lives in `routes/issues.ts`, not `src/filter.ts` as the spec says, so the export reuses it from there. `src/filter.ts` is unchanged.
- The test reads the response with `app.request` because `call` parses JSON only.
