## Acceptance

- AC-1: The CSV has a header row: key, title, state, priority, assignee, estimate. Test: services/api/tests/issues-export.test.ts
- AC-2: Only issues that match the filter are in the file. Test: services/api/tests/issues-export.test.ts
- AC-3: Commas, quotes and new lines inside a title are escaped. Test: services/api/tests/issues-export.test.ts
- AC-4: Issues from another workspace never appear. Test: services/api/tests/issues-export.test.ts

## Non-goals

- No new filter fields. The export reuses `matches()` from `services/api/src/filter.ts` unchanged.
- No export formats other than CSV, and no paging, streaming or column picker.
- No change to the list route's behaviour or response shape.
- No schema or `db.ts` change.
- No board-side filter UI. The board filters only by column in the client.

## Assumptions

Each of these answers an open question from triage. No person was available to answer them.

1. "Same filter as the board" means the same `filter` JSON query param that `GET /api/issues` takes. The same `parseFilter` and `matches()` apply.
2. A malformed filter returns 400 with a JSON error, as the list route does. It does not return an empty CSV.
3. The assignee column is the member's display name. An unassigned issue gives an empty cell.
4. A null estimate gives an empty cell, not 0.
5. State and priority are the raw stored values, not display labels.
6. Lines end in CRLF (RFC 4180). The response is `text/csv` with `Content-Disposition: attachment; filename="issues.csv"`.
7. The route must be registered before `/:id` in `routes/issues.ts`. Otherwise "export.csv" is read as an issue id.
8. Rows come from `listIssues(db, member.workspaceId)`. This keeps AC-4 true, and other workspaces' rows are never read.
9. Escaping follows RFC 4180. A field containing a comma, a quote or a newline is wrapped in double quotes, and inner quotes are doubled.
10. A "Download CSV" link on the Board page is in scope, but it is a small add-on. The endpoint is the required part.
11. The link passes the board's current `filter` through to the export URL. If the Board has no filter state, the link exports all issues.
12. Spreadsheet formula injection is not guarded. A title starting with `=` is written as is. It is a risk to flag in review, not part of the ACs.
13. All four ACs share one new test file, `services/api/tests/issues-export.test.ts`. It uses `helpers.ts` like `api.test.ts`.

## Plan

1. Write `services/api/tests/issues-export.test.ts` first, with one test per AC. Cover a second workspace, a filter that matches some issues, a title containing `,`, `"` and a newline, and a malformed filter returning 400. All of these fail at this point.
2. Add a small `toCsv` helper that escapes fields and joins rows with CRLF. Put it in `services/api/src/routes/issues.ts`, or in a new `services/api/src/csv.ts` if that file gets long.
3. Add `GET /export.csv` in `services/api/src/routes/issues.ts`, before `/:id`. It reuses `ListQuery`, `parseFilter`, `listIssues` and `matches`. It resolves assignee names and sets the CSV headers.
4. Add an `exportUrl(filter)` helper to `apps/web/src/api.ts`.
5. Add a "Download CSV" link to `apps/web/src/pages/Board.tsx`.
6. Run `bun test services/api/tests`, then `bun run check` and `bun run check-spec .ai-sdlc/runs/ILI-107/spec.md`.
