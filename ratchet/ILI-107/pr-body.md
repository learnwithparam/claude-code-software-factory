# ILI-107: Export filtered issues to CSV

## Acceptance criteria

| AC | Test | Result |
|---|---|---|
| AC-1 | `services/api/tests/api.test.ts` | pass |
| AC-2 | `services/api/tests/api.test.ts` | pass |
| AC-3 | `services/api/tests/api.test.ts` | pass |
| AC-4 | `services/api/tests/api.test.ts` | pass |

## Non-goals untouched

- No change to GET /api/issues or to the filter grammar.
- No other export formats, no column picker, no paging or streaming.
- No fix for the `services/api/src/filter.ts` and `packages/filter` case mismatch in contains. The export uses whichever one the list route uses.
- No change to auth, the database schema or the sync worker.
- No web test in e2e. The board link is checked by hand.

## Assumptions

- Q: Does the export take the board's filter in the same `?filter=` JSON parameter as GET /api/issues? A: Yes. It uses the same parseFilter and matches path. A bad filter returns 400, as the list route does.
- Q: Is the assignee cell empty for an unassigned issue? A: Yes. The name comes from the members table in the same workspace. If the member row is missing, the cell is also empty.
- Q: Is the estimate cell empty when an issue has no estimate? A: Yes.
- Q: CRLF or LF? A: CRLF after every row, including the header, as in RFC 4180. There is one CRLF after the last row.
- Q: Does the board get a download link? A: Yes. A plain link in `apps/web/src/pages/Board.tsx` passes the current filter to the export URL.
- Q: Which headers are sent? A: `Content-Type: text/csv; charset=utf-8` and `Content-Disposition: attachment; filename="issues.csv"`.
- Q: When is a field quoted? A: When it holds a comma, a double quote, CR or LF. Inner double quotes are doubled.
- Q: How is the workspace scoped? A: Rows come only from the caller's workspace, through the existing listIssues scope.
- Q: Is a cell that starts with `=`, `+`, `-` or `@` guarded against spreadsheet formula injection? A: No, not in this ticket. Titles are written as is, apart from the escaping above. This is worth a follow-up ticket.
- Q: Where does the route go? A: `GET /api/issues/export.csv` must be registered before any `/api/issues/:id` route so that `:id` does not catch it.
- Q: Where do the tests go? A: All four ACs are tested in `services/api/tests/api.test.ts`, which the triage already names.

## Hotspots

- `apps/web/src/api.ts` (medium)
- `apps/web/src/pages/Board.tsx` (medium)
- `services/api/src/csv.ts` (medium)
- `services/api/src/issues.ts` (medium)
- `services/api/src/routes/issues.ts` (medium)
- `services/api/tests/api.test.ts` (medium)

## Evidence

verify GREEN on 3ef9e76b9c75: fast-tests, pr-gate, holdout

## UI judge (advisory)

Score 3/10. A small model read the spec and the apps/web diff.
No gate reads this score.

- The shown diff has no CSV builder (`services/api/src/csv.ts`), so the header row, the column order, CRLF line endings and the RFC 4180 quoting and escaping of AC-1 and AC-3 cannot be checked.
- The shown diff has no `GET /api/issues/export.csv` route in `routes/issues.ts` or `app.ts`. The parseFilter call, the 400 on a bad filter, the `Content-Type` and `Content-Disposition` headers, and the route ordering before `/api/issues/:id` are all unverified.
- The shown diff has no workspace-scoped helper in `services/api/src/issues.ts` that fills in the assignee name from the members table. AC-1's name-not-id requirement and AC-4's workspace isolation are unverified.
- The shown diff has no test changes in `services/api/tests/api.test.ts`. Plan step 1 (one failing test per AC, written first) is missing, so none of the four ACs has a test.
- The board does not pass the current filter. `Board.tsx` calls `downloadIssuesCsv()` with no argument, while the spec says the link passes the current filter. The client helper's comment says the board has no filter yet, which contradicts the assumption.
- The spec asks for a plain link. The page uses a button that fetches the file with a bearer token and then saves a blob. This is a reasonable choice, since a plain link cannot send the auth header, but it departs from the wording and should be noted.
- The web side is otherwise sound: the download name is `issues.csv`, the error path reads the JSON `error` field, the object URL is revoked, and the button sits in the header. This part matches the spec's Board and download assumptions.
