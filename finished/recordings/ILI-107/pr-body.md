# ILI-107: Export filtered issues to CSV

## Acceptance criteria

| AC | Test | Result |
|---|---|---|
| AC-1 | `services/api/tests/issues-export.test.ts` | pass |
| AC-2 | `services/api/tests/issues-export.test.ts` | pass |
| AC-3 | `services/api/tests/issues-export.test.ts` | pass |
| AC-4 | `services/api/tests/issues-export.test.ts` | pass |

## Non-goals untouched

- No export button or other change in `apps/web`, including `Board.tsx`.
- No change to `GET /api/issues`, `src/filter.ts` or `packages/filter`.
- No pagination, streaming, column choice or other formats.
- No change to `src/db.ts`, `src/auth.ts` or `src/secrets/` (high risk paths).
- No new entry in the typed client `src/routes.ts`.

## Assumptions

- Filter: the route takes the same optional `filter` query (a JSON Filter) as the list route. It reuses `parseFilter` and `matches` from `src/filter.ts`. A bad filter gives the same 400 JSON error.
- The contains rule is case-insensitive, as in the api copy of the filter. The export does not change the disagreement with `packages/filter`.
- The assignee cell is the member's name from the members table, joined on `assignee_id`. A null assignee gives an empty cell. A member name that contains a comma or quote is escaped like a title.
- A null estimate gives an empty cell. State and priority are written as stored.
- Escaping follows RFC 4180: a cell with a comma, double quote, CR or LF is wrapped in double quotes, and inner quotes are doubled. Rows end with CRLF, and the header is the first row.
- The response is `Content-Type: text/csv; charset=utf-8` and `Content-Disposition: attachment; filename="issues.csv"`. This is the one non-JSON success reply. Errors stay JSON.
- The route is registered before `GET /:id`, so `export.csv` is not read as an issue id.
- Scope: the export reads only the caller's workspace id from `context.get("member")`. Another workspace gives no rows, not 403 or 404.
- The empty result is a header row only, with status 200.
- The cell text is not guarded against spreadsheet formulas (a title that starts with `=`). This is an open choice for a later ticket.
- Rows keep the order `listIssues` returns.
- The assignee name comes from a new helper in `src/issues.ts` (or a join in the export query). The test seeds two workspaces with `freshApp` and `call` from `tests/helpers.ts`.

## Hotspots

- `services/api/src/csv.ts` (medium)
- `services/api/src/issues.ts` (medium)
- `services/api/src/routes/issues.ts` (medium)
- `services/api/tests/issues-export.test.ts` (medium)

## Evidence

verify GREEN on 8ff5d90e3313: fast-tests, pr-gate, holdout
