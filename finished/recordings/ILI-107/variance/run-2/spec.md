# ILI-107: Export filtered issues to CSV

## Acceptance

- AC-1: The CSV has a header row: key, title, state, priority, assignee, estimate. The assignee column holds the person's name, not their id. Test: services/api/tests/export.test.ts
- AC-2: Only issues that match the filter are in the file. Test: services/api/tests/export.test.ts
- AC-3: Commas, quotes and new lines inside a title are escaped. Test: services/api/tests/export.test.ts
- AC-4: Issues from another workspace never appear. Test: services/api/tests/export.test.ts

## Non-goals

- No export button or other change in `apps/web`, including `Board.tsx`.
- No escaping of titles that start with `=`, `+`, `-` or `@`. ILI-107r owns that fix.
- No pagination, no streaming, and no column choice.
- No new role or permission check.
- No change to `GET /api/issues` or to the filter language.
- No fix for the `services/api/src/filter.ts` case difference, and no fix for any other seeded fault.

## Assumptions

- Route: add `GET /export.csv` to the issues router in `services/api/src/routes/issues.ts`. The full path is `/api/issues/export.csv`. Register it before `GET /:id`, or the id route catches it.
- Filter: read the same `?filter=<JSON>` query parameter as the list route and parse it the same way. No filter exports every issue in the workspace. An invalid filter returns 400 with the same error text as the list route.
- Scope: list issues with `member.workspaceId`, as the list route does. This is what makes AC-4 hold.
- Order: rows follow the list route's order, by issue number.
- Columns: state and priority are the stored values, such as `backlog` and `none`, not display labels.
- Assignee: write the member's name from the members table. An issue with no assignee gets an empty cell. A null estimate gets an empty cell.
- Escaping: follow RFC 4180. Quote a field that contains a comma, a double quote, CR or LF. Double any quote inside it. Use CRLF line endings. The header row is written even when no issue matches.
- Response headers: `Content-Type: text/csv; charset=utf-8` and `Content-Disposition: attachment; filename="issues.csv"`. The ticket does not name them, so both are my choice.
- Permissions: any authenticated member of the workspace may export, as with the list route.
- Files: the escaping helper goes in the new `services/api/src/csv.ts`. The assignee lookup goes in `services/api/src/issues.ts`. Tests go in `services/api/tests/export.test.ts`. All are under `services/**`, so the risk is medium.
- If a web button is wanted, add `apps/web/src/pages/Board.tsx` to the file list. It is also medium risk.
- The `holdout/` folder was not read.

## Plan

1. Write `services/api/tests/export.test.ts` first, with one test per AC. Add a header-only case for an empty result and an invalid-filter 400 case. Run it and see it fail.
2. Add `services/api/src/csv.ts` with a field escaper and a row joiner, following RFC 4180 with CRLF.
3. Add a function in `services/api/src/issues.ts` that lists the workspace's issues with the filter applied and returns the assignee's name.
4. Add `GET /export.csv` in `services/api/src/routes/issues.ts`, before `/:id`. Reuse the list route's filter parsing and error text, then set the two headers.
5. Run `bun test ./services/api/tests/export.test.ts` and `bun test ./services/api/tests/api.test.ts` to check the existing routes still pass.
6. Run `bun run check lint` and `bun run check typecheck`. Fix any error they report at its cause.
