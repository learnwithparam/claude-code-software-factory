# ILI-107: Export filtered issues to CSV

## Acceptance

- AC-1: The CSV has a header row: key, title, state, priority, assignee, estimate. The assignee column holds the person's name, not their id Test: services/api/tests/export.test.ts
- AC-2: Only issues that match the filter are in the file Test: services/api/tests/export.test.ts
- AC-3: Commas, quotes and new lines inside a title are escaped Test: services/api/tests/export.test.ts
- AC-4: Issues from another workspace never appear Test: services/api/tests/export.test.ts

## Non-goals

- No export button or other change in `apps/web`, although the ticket's `area` names it.
- No protection against spreadsheet formulas in titles. ILI-107r covers that.
- No change to `GET /api/issues`, `packages/filter`, the database schema, auth, the outbox or the worker.
- No pagination, column choice, sort option or Excel byte order mark.
- No entry in the typed client in `services/api/src/routes.ts`, which describes JSON replies.

## Assumptions

No person could answer in this run, so each question has its suggested answer.

- Which filter form? The same `filter` query JSON string as `GET /api/issues`, checked with `queryOf(ListQuery)` and `parseFilter`.
- Bad filter? 400 with the same JSON error as the list route.
- No filter? Export every issue in the member's workspace.
- Which match rules? `services/api/src/filter.ts`, as the list route uses, so `contains` ignores case.
- Row order? The list order, by issue number.
- Unassigned issue, or an assignee not found in this workspace? An empty assignee cell.
- Empty estimate? An empty cell. An estimate of 0 is written as `0`.
- State and priority? The stored values, not the board labels.
- Escaping? RFC 4180: quote a cell holding a comma, quote, CR or LF, and double inner quotes. Apply it to every cell, names included.
- Line endings? CRLF between rows and after the last row.
- Response? 200, `text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="issues.csv"`.
- Header row? Exactly `key,title,state,priority,assignee,estimate`, present even when no issue matches.
- Should `apps/web` change? No. The ticket asks only for the GET route.

## Plan

1. Write `services/api/tests/export.test.ts` with one test per AC, using `freshApp` and `app.request`, since `call` parses JSON. AC-4 also filters on a value that matches another workspace's issue. Confirm the tests fail.
2. Add `services/api/src/csv.ts`, which turns rows of cells into escaped CSV text.
3. In `services/api/src/routes/issues.ts`, add `GET /export.csv` above `GET /:id`, so `:id` does not capture it.
4. In that route, reuse `parseFilter`, `listIssues` and `matches` with the member's workspace id.
5. Map assignee ids to names with a parameterized query on `members` for that workspace, then return the CSV with its headers. `services/api/src/app.ts` needs no change.
6. Run `bun test ./services/api/tests/export.test.ts ./services/api/tests/api.test.ts`, `bun run check lint` and `bun run check typecheck`.

## Open problem for a person

- The stop gate blocked three times with the same result: 417 tests pass and 1 fails, in `factory/tests/stale.test.ts`. `git apply` of `finished/reference/ILI-115.patch` does not apply there.
- It is not fixed. This spec stage changes no code, and the fix would fall outside ILI-107, possibly in high-risk `factory/**`.
- The cause is unknown. Someone should look at it before trusting this branch's test results.
