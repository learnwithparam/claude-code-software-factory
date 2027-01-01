# ILI-107: Export filtered issues to CSV

## Acceptance

- AC-1: The CSV has a header row: key, title, state, priority, assignee, estimate. The assignee column holds the person's name, not their id Test: services/api/tests/export.test.ts
- AC-2: Only issues that match the filter are in the file Test: services/api/tests/export.test.ts
- AC-3: Commas, quotes and new lines inside a title are escaped Test: services/api/tests/export.test.ts
- AC-4: Issues from another workspace never appear Test: services/api/tests/export.test.ts

## Non-goals

- No filter builder on the board, and no new filter fields or operators.
- No change to how filters match. `services/api/src/filter.ts` and `packages/filter` stay as they are.
- No choice of columns, sort order or file format, and no paging or streaming.
- No check on `assigneeId` when an issue is created or changed.
- No change to `auth.ts`, `db.ts`, `secrets/` or the database tables.

## Assumptions

- Filter: "the same filter as the board" means the optional `?filter=` JSON of `GET /api/issues`, with the same parsing and matching. No filter returns every issue in the workspace.
- Errors: a bad filter returns the same 400 JSON error as `GET /api/issues`. A missing token returns 401.
- `search` or other extra query values are ignored.
- Header: exactly `key,title,state,priority,assignee,estimate`. An empty result is the header row alone.
- Values: state and priority are the stored values, such as `todo` and `high`. A missing assignee or estimate is an empty cell, and 0 stays `0`.
- Names: look them up only among members of the caller's workspace. An assignee id from another workspace gives an empty cell.
- Order: rows follow `listIssues`, by issue number. This is not the board's priority order within a column.
- Escaping: a cell with a comma, double quote, CR or LF is wrapped in double quotes, and inner quotes are doubled. This applies to every cell, including names.
- Format: rows end with CRLF, including the last one. The text is UTF-8 with no BOM.
- Spreadsheet formulas: a title or name starting with `=`, `+`, `-`, `@`, tab or CR gets a leading `'`, so a spreadsheet does not run it. Such cells differ from the stored text.
- Headers: `content-type: text/csv; charset=utf-8` and `content-disposition: attachment; filename="issues.csv"`.
- CSV is the one exception to the api rule that every reply is JSON. Errors stay JSON.
- Web: the ticket's area names `apps/web`, so the board gets a "Download CSV" button. "All issues" sends no filter. "Assigned to me" sends `{"field":"assigneeId","op":"eq","value":<viewer id>}`.
- The button fetches the file with the bearer token and saves it. A plain link would get 401. A failed download shows an error with role alert.

## Plan

1. Write `services/api/tests/export.test.ts` with at least one failing test per AC. Read the reply as text through `app.request`, because the `call` helper parses JSON. Cover a bad filter and the formula prefix too.
2. Add `services/api/src/csv.ts`, which turns issues and a map of member names into CSV text with the escaping above.
3. In `services/api/src/routes/issues.ts`, add `GET /export.csv` before `GET /:id`. Reuse `parseFilter`, `listIssues` and `matches`, and read member names by workspace id.
4. Add a download function to `apps/web/src/api.ts`, keeping `ApiError` for failed replies.
5. Add the button to `apps/web/src/pages/Board.tsx`, with any style in `apps/web/src/styles.css`. Add a browser test in `e2e/specs/board.spec.ts` for both scopes, and check widths 1440 and 375.
6. Run `bun run check lint`, `bun run check typecheck`, `bun test ./services/api/tests/` and `bun run e2e`.

## Notes

- The fast tests still fail at the third stop-gate block: 417 pass and 1 fails. `factory/tests/stale.test.ts` cannot apply `finished/reference/ILI-115.patch`.
- This spec stage did not fix it, because it plans and never changes files. A person needs to look at that patch against the current branch before the gate can pass. I have not confirmed the root cause.
