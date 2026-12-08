# ILI-107: Export filtered issues to CSV

## Acceptance

- AC-1: The CSV has a header row: key, title, state, priority, assignee, estimate. The assignee column holds the person's name, not their id. Test: services/api/tests/api.test.ts
- AC-2: Only issues that match the filter are in the file. Test: services/api/tests/api.test.ts
- AC-3: Commas, quotes and new lines inside a title are escaped. Test: services/api/tests/api.test.ts
- AC-4: Issues from another workspace never appear. Test: services/api/tests/api.test.ts

## Non-goals

- No download button or link on the web board. `apps/web` is only named as an area.
- No new filter syntax. The export reuses the `?filter=` JSON of `GET /api/issues`.
- No guard against spreadsheet formula injection.
- No change to `GET /api/issues`, the schema, or the sync worker.
- No fix for the `filter.ts` case mismatch with `packages/filter`.

## Assumptions

Each is a question a person would normally answer, with my suggested answer.

- Which filter does "the same filter as the board" mean? The board has no saved filter, so use the `?filter=` JSON from `GET /api/issues`, parsed by the same `parseFilter` and `matches`.
- Where does the route go? `GET /api/issues/export.csv` is registered before `GET /:id` in `routes/issues.ts`. Otherwise `/:id` captures it.
- Where does the assignee name come from? A lookup in the members table, within the caller's workspace. An unassigned issue, or an assignee with no member row, gets an empty cell.
- What about an empty estimate, or no matching issues? An empty estimate gets an empty cell. No matches gives the header row only.
- What escaping rule? RFC 4180. A field containing a comma, a double quote, CR or LF is wrapped in double quotes, with inner quotes doubled. Rows end with CRLF.
- What happens on bad filter JSON? It returns the existing 400 JSON error, not CSV.
- What headers does the response carry? `Content-Type: text/csv; charset=utf-8` and `Content-Disposition: attachment; filename="issues.csv"`. No BOM. Rows keep the list order.
- Formula injection (a title starting with `=`, `+`, `-` or `@`) is left out of scope. A person should decide this later.
- How is AC-4 met? Only `context.get("member").workspaceId` is queried, so other workspaces are never read. The test seeds a second workspace and checks its issue is absent.
- Which files change? `services/api/src/routes/issues.ts`, `services/api/src/issues.ts` (a member-name lookup), the new `services/api/src/csv.ts`, and `services/api/tests/api.test.ts`.

## Plan

1. Write four failing tests in `services/api/tests/api.test.ts`, one per AC. Include a second workspace, a title with a comma, a quote and a newline, and a filter that excludes some issues.
2. Add `services/api/src/csv.ts`, with one function that escapes a field and one that builds a CSV text from rows.
3. Add a query in `services/api/src/issues.ts` that lists the workspace's issues with the assignee's name.
4. Add `GET /export.csv` in `routes/issues.ts` before `/:id`. It reuses `parseFilter` and `matches` and sets the CSV headers.
5. Run `bun test ./services/api/tests/api.test.ts`, `bun run check lint` and `bun run check typecheck`.
