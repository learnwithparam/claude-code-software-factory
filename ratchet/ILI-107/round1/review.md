ILI-107 review

**Checked against the ticket**
- AC-1: `routes/issues.ts:64-85` builds the header `key,title,state,priority,assignee,estimate`. The assignee is looked up through `memberNames`. The test at `api.test.ts` "AC-1" checks the header row. It also checks that a person's name appears and that no `mem-` id leaks. It would fail without the change, because the route would return 404 or be read as `/:id`.
- AC-2: the route uses the same `parseFilter` and `matches` as the list route. A bad filter returns 400. The test compares the export keys with the filtered list for `state eq done`. It also checks that the export has fewer than 24 rows.
- AC-3: `escapeField` in `csv.ts` quotes any field with a comma, quote, CR or LF. It doubles inner quotes. The test checks a title that contains all three.
- AC-4: both `listIssues` and `memberNames` are scoped by `workspaceId` from the authenticated member. The test checks that carol sees 8 rows and no `ACME-` keys.
- Route order: `/export.csv` is registered before `/:id`, so it is not shadowed.
- Auth: the route sits under `/api/*` with `requireMember`, so the workspace comes from the token. The query goes through `queryOf(ListQuery)`, so the schema check is not skipped.
- Scope: the diff touches only the api route, its helpers, the web download button, and the api test. No test was deleted or weakened. No secret was added. The web client sends a bearer token from saved state and adds nothing else.

**Problems that would break behaviour, leak data or break a rule**
None.

**Notes**
1. `api.test.ts` AC-4: the second `expect` (`startsWith("GLOBEX-") || !startsWith("ACME-")`) adds nothing beyond the `not.toContain("ACME-")` line after it.
2. `api.test.ts` AC-1: the assignee check passes if any one row has a known name. It does not check that each issue shows its own assignee's name.
3. `csv.ts`: a title that starts with `=`, `+`, `-` or `@` is written as is. A spreadsheet may run it as a formula. The ticket does not ask for protection, so this is left as a follow-up.
4. `Board.tsx`: the export button does not catch errors, because `void downloadIssuesCsv()` drops the rejection. A failed export is silent for the user.

**Assumptions**
- "The same filter as the board" means the existing `filter` query parameter, as used by `GET /api/issues`. The board has no filter UI yet, so the button exports everything.
- CRLF line endings and quoting only when needed are acceptable CSV choices.

VERDICT: clean
