# ILI-107: Export filtered issues to CSV

## Acceptance

- AC-1: The CSV has a header row: key, title, state, priority, assignee, estimate. The assignee column holds the person's name, not their id. Test: services/api/tests/api.test.ts
- AC-2: Only issues that match the filter are in the file. Test: services/api/tests/api.test.ts
- AC-3: Commas, quotes and new lines inside a title are escaped. Test: services/api/tests/api.test.ts
- AC-4: Issues from another workspace never appear. Test: services/api/tests/api.test.ts

## Non-goals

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

## Plan

1. Write the failing tests first in `services/api/tests/api.test.ts`, one for each AC.
2. Add `services/api/src/csv.ts`, a pure function that escapes a field and builds CSV text with CRLF line endings.
3. In `services/api/src/issues.ts`, add a helper that returns the filtered rows of the workspace with the assignee name filled in.
4. In `services/api/src/routes/issues.ts` and `services/api/src/app.ts`, add `GET /api/issues/export.csv` with the filter parse, the 400 on a bad filter, and the two headers.
5. In `apps/web/src/pages/Board.tsx`, add the download link that carries the current filter.
6. Run `bun run check lint`, `bun run check typecheck` and `bun test ./services/api/tests/api.test.ts`.
