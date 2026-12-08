# Review of ILI-107: Export filtered issues to CSV

## Checks

- **AC-1:** The header row is written by `buildCsv`. The assignee column is filled from `memberNames`, so it holds a name and not a `mem-` id. The test checks the exact header, the content type, "Alice Park", and that no `mem-` appears. Without the route, the request would fall to `/:id` or 404, so the test fails without the change.
- **AC-2:** The route reuses `parseFilter` and `matches`, the same pair the board list uses. The test compares the row count against the filtered list from `/api/issues`, and it checks that issue keys outside the filter are absent. It would fail without the change.
- **AC-3:** `escapeField` quotes a field that has a comma, a quote, CR or LF, and doubles inner quotes. The test posts a title with all three and checks the exact escaped text.
- **AC-4:** `listIssues` and `memberNames` both take `member.workspaceId` from the context. The test creates an issue as carol, then checks that alice's export has neither its title nor a `GLOBEX-` key.
- **Scope:** Four files changed: one new helper, one new query, one route and the tests. Nothing the ticket leaves alone was touched. `src/auth.ts`, `src/db.ts` and `src/secrets/` are not in the diff.
- **Tests:** None were weakened or deleted. The diff only adds tests.
- **Security:**
  - The route is registered before `/:id`, so `export.csv` is not read as an id.
  - The query goes through `queryOf(ListQuery)`, and the filter goes through `FilterSchema`.
  - The route is in `issueRoutes`, which is mounted under `/api`, so it gets the same auth as the other issue routes.
  - No secret is added.
- **Errors:** A bad filter returns a JSON 400, as the api CLAUDE.md asks.

## Problems that break behaviour, leak data or break a rule

None.

## Notes

1. `services/api/src/routes/issues.ts:64-87`: the filter parse and the list step repeat the logic of the `/` route. This is fine for now, but a shared helper would stop the two from drifting apart.
2. `services/api/src/csv.ts:10`: a title that starts with `=`, `+`, `-` or `@` is exported as is. A spreadsheet may read it as a formula. The ticket does not ask for protection against this, so it is left out.
3. `services/api/src/routes/issues.ts:77`: an assignee id with no matching member exports as an empty cell. This is reasonable, but no test covers it.
4. The ticket lists `apps/web` in its area, but the acceptance lines cover only the api. No web change was made, and that matches the acceptance lines.

## Assumptions

- The ticket's "area: apps/web" means no export button is needed, because no acceptance line asks for one.
- Rows end with CRLF, and the last row ends with CRLF too. This follows RFC 4180, and the tests are written to match.
- A missing estimate or assignee is exported as an empty cell.

VERDICT: clean
