**Review of ILI-107: Export filtered issues to CSV**

I read the ticket, the evidence, the diff, `routes/issues.ts` and `app.ts`. I ran nothing.

**Acceptance coverage**
- **AC-1:** The header row and the assignee name are covered by "the file starts with the header row and names the assignee". It checks the exact header line, `Bob Diaz` in the row, and that the id is absent. It would fail without the change.
- **AC-2:** "only issues that match the filter are exported" checks that the row count equals the matching issue count plus one. It also checks that the filter keeps fewer rows than the full list. An empty match and a bad filter are covered too.
- **AC-3:** The escaping test sends a title with a comma, quotes and a newline. It checks the exact quoted output. `csvField` follows RFC 4180.
- **AC-4:** The carol test checks that her export has no `ACME-` rows and does have `GLOBEX-` rows. `memberNames` and `listIssues` both filter by workspace id.

**Scope and safety**
- The change touches only the four files named in the evidence. It edits no existing test and deletes none.
- `/export.csv` is registered before `/:id`, so the path is not captured as an issue id.
- The route sits behind `requireMember` through `/api/*`, and it reads the workspace from the member, not from the request.
- The filter goes through `FilterSchema` and the `queryOf` check.
- The SQL uses a `?` param. The diff contains no secret.
- A bad filter returns a JSON 400, as the api rules ask.

**Problems that would break behaviour, leak data or break a rule**
- None.

**Notes (small)**
1. `services/api/src/routes/issues.ts:64-87`: the list route and the export route repeat the parse-and-filter steps. A shared helper would keep them in step later. It does not matter now.
2. `services/api/src/routes/issues.ts:70`: the export uses `services/api/src/filter.ts`, the small copy that differs from `packages/filter` on case in contains. That matches the board's `GET /api/issues`, so the export agrees with the list.
3. `services/api/src/csv.ts:9-14`: a title that starts with `=`, `+`, `-` or `@` is written as-is. A spreadsheet may read it as a formula. The ticket does not ask for protection, so I left it out of the verdict.
4. The ticket's area lists `apps/web`, but the acceptance lines ask only for the endpoint. The diff has no web change, so there is no export button on the board. I take that as out of scope.

**Assumptions**
- An unassigned issue, or an assignee id with no member row, gives an empty assignee cell. The ticket does not say which.
- A null estimate gives an empty cell.
- The filename `issues.csv` and the `attachment` header are the builder's choice. The ticket does not name them.

VERDICT: clean
