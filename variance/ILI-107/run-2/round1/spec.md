# ILI-107: Export filtered issues to CSV

## Acceptance

- AC-1: The CSV has a header row: key, title, state, priority, assignee, estimate. The assignee column holds the person's name, not their id. Test: services/api/tests/api.test.ts
- AC-2: Only issues that match the filter are in the file. Test: services/api/tests/api.test.ts
- AC-3: Commas, quotes and new lines inside a title are escaped. Test: services/api/tests/api.test.ts
- AC-4: Issues from another workspace never appear. Test: services/api/tests/api.test.ts

## Non-goals

- No export button or any other change in apps/web, even though the ticket's area lists it.
- No formula-injection escaping (a leading `=`, `+`, `-` or `@`). That belongs to follow-up ILI-107r, which is blocked_by ILI-107.
- No new sort order, no paging, and no choice of columns.
- No change to GET /api/issues or to `parseFilter` and `matches`.
- No fix for any other backlog fault, such as the `filter.ts` copy that differs in case.

## Assumptions

- The export takes the same optional `filter` query parameter as GET /api/issues (a JSON filter string). It uses the same `parseFilter` and `matches` code, so the rows are exactly the board's filtered issues.
- An invalid filter gets 400 with `{ error }`, as the list route does. The body is CSV only on success.
- Rows come only from `context.get("member").workspaceId`. A row in another workspace is never read (AC-4).
- The assignee cell is the member's name, looked up by `assignee_id` in the same workspace. An issue with no assignee, or an id that is not found, gets an empty cell.
- An empty estimate gets an empty cell. Key, title, state and priority are written as stored, with no translation.
- Escaping follows RFC 4180. A field with a comma, double quote, CR or LF is wrapped in double quotes, and inner double quotes are doubled. Rows end with CRLF. No UTF-8 BOM is added.
- The response is 200 with `Content-Type: text/csv; charset=utf-8` and `Content-Disposition: attachment; filename="issues.csv"`. The filename is a fixed string.
- The `/export.csv` route must be registered before `GET /:id` in `routes/issues.ts`. Otherwise Hono matches `export.csv` as an issue id.
- Rows keep the order `listIssues` already returns.
- The risk tier is medium. `services/api/src/csv.ts` is a new file, and its tier was inferred from the `services/**` rule in `.ai-sdlc/governance.json`.
- All four tests go in the existing `services/api/tests/api.test.ts`.
- This is not an epic. It is one route plus a small CSV writer, and it ships and tests alone.
- The spec stage changed no code. The stop gate's one failing fast test, `tests/scripts/grade-tree.test.ts`, fails on all three stops because `rsync` is not installed on this machine. It has nothing to do with this ticket. The fix is to install `rsync` on the machine, not to change code or tests. This run does not install it.

## Plan

1. Write failing tests in `services/api/tests/api.test.ts`, one per AC: header and assignee name, filter match, escaping, and workspace isolation.
2. Add `services/api/src/csv.ts` with a function that escapes one field and one that builds the CSV text from rows.
3. Add a function in `services/api/src/issues.ts` that returns the workspace's issues with assignee names, using the existing list query and `matches`.
4. Add `GET /export.csv` in `services/api/src/routes/issues.ts`, before `GET /:id`. It returns 400 for a bad filter and sets the CSV headers on success.
5. Register the route in `services/api/src/routes.ts` only if the router needs it.
6. Run `bun test ./services/api/tests/api.test.ts`, `bun run check lint` and `bun run check typecheck`.
