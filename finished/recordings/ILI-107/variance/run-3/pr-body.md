# ILI-107: Export filtered issues to CSV

## Acceptance criteria

| AC | Test | Result |
|---|---|---|
| AC-1 | `services/api/tests/api.test.ts` | pass |
| AC-2 | `services/api/tests/api.test.ts` | pass |
| AC-3 | `services/api/tests/api.test.ts` | pass |
| AC-4 | `services/api/tests/api.test.ts` | pass |

## Non-goals untouched

- No download button or link on the web board. `apps/web` is only named as an area.
- No new filter syntax. The export reuses the `?filter=` JSON of `GET /api/issues`.
- No guard against spreadsheet formula injection.
- No change to `GET /api/issues`, the schema, or the sync worker.
- No fix for the `filter.ts` case mismatch with `packages/filter`.

## Assumptions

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

## Hotspots

- `services/api/src/csv.ts` (medium)
- `services/api/src/issues.ts` (medium)
- `services/api/src/routes/issues.ts` (medium)
- `services/api/tests/api.test.ts` (medium)

## Evidence

verify GREEN on d6cbf026346c: fast-tests, pr-gate, holdout
