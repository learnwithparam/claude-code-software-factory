**Problems**

None. I found nothing that breaks behaviour, leaks data or breaks a rule.

- **AC-1:** `services/api/tests/issues-export.test.ts:117` checks the header row. It also checks that the first row holds "Alice Park" and not the id. Without the change the route doesn't exist, so the test would fail.
- **AC-2:** the filter test at line 130 would fail without the filter step. The route filters with the same `parseFilter` and `matches` as the board list (`services/api/src/routes/issues.ts:64`).
- **AC-3:** `escapeCell` in `services/api/src/csv.ts` follows RFC 4180. The test at line 139 covers a title with a comma, quotes and a newline.
- **AC-4:** the query is scoped by `issues.workspace_id = ?` using the member's workspace (`services/api/src/issues.ts`). The test at line 147 uses the other workspace's member and expects only its 8 `GLOBEX-` rows.
- **Scope:** the diff touches only the csv helper, the issue query, the issues route and a new test file. No existing test was changed or deleted, and no secret was added.
- **Route order:** `/export.csv` is registered before `/:id`, so it is not caught as an issue id.
- **Input checks:** the query goes through `queryOf` and the filter through `FilterSchema`.

**Notes**

1. The CSV is not protected against spreadsheet formula injection. A title starting with `=`, `+`, `-` or `@` is written as is. This is not in the acceptance lines, so it is not blocking.
2. The ticket lists `apps/web` in its area, but no UI change was made. The acceptance lines only cover the API, so I read the ticket as API-only.
3. `services/api/CLAUDE.md` says every reply is JSON. The CSV reply is the ticket's intent, but the CLAUDE.md could say it is an exception.
4. The AC-2 test at line 135 checks the state with `row.split(",").includes("done")`. This is loose but acceptable. It would match any field equal to "done".
5. `listIssuesWithAssigneeName` joins `members` on id only. This is safe while an assignee is always in the same workspace.

**Assumptions**

- I took the `assignee` column to be the member's `name`, as the ticket line says.
- I took CRLF line endings and a trailing CRLF to be acceptable, since RFC 4180 specifies them.

VERDICT: clean
