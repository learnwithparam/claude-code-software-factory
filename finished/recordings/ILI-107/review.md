VERDICT: clean

## Review of ILI-107

**Blocking problems:** none.

**Acceptance coverage** (all in `services/api/tests/issues-export.test.ts`)
- AC-1: the test checks the exact header line and the `text/csv` content type. It would fail without the route.
- AC-2: the test compares a `done` filter against the unfiltered export. A second test checks that a malformed filter returns 400.
- AC-3: the test creates the title `Fix a, "b"\nc` and expects `"Fix a, ""b""\nc"` in the output.
- AC-4: the test exports as alice (ACME) and as carol (GLOBEX). It checks row counts and that no `GLOBEX-` rows appear in alice's file and no `ACME-` rows in carol's.

**Scope**
- The diff touches only `routes/issues.ts`, the new test file and the run's `build.md`.
- It adds no filter fields, schema or `db.ts` changes, and it leaves the list route alone.
- The route is registered before `/:id`, so `export.csv` is not read as an issue id.

**Tests, secrets and access**
- No test was weakened or deleted.
- The route sits under `/api/*` behind `requireMember` (`app.ts:31`).
- The filter goes through `queryOf(ListQuery)` and `parseFilter`.
- Rows come from `listIssues(db, workspaceId)`. The members query uses the same `workspaceId`, so assignee names can't leak across workspaces.
- No secrets are added.

**Notes**
1. Formula injection is not guarded. A title starting with `=`, `+`, `-` or `@` is written as is. The spec lists this as assumption 12, so it is a known risk, not a defect. `services/api/src/routes/issues.ts:55`.
2. The AC-2 test checks `line.includes(",done,")`. A title containing `,done,` could satisfy that check by accident. Parsing the state column would be stricter. `issues-export.test.ts:120`.
3. The tests don't cover a null estimate or an unassigned issue giving empty cells (spec assumptions 3 and 4). The code handles both.
4. The tests don't check the `Content-Disposition` header (assumption 6).
5. The "Download CSV" link and `exportUrl` helper (spec plan steps 4 and 5) were not built. The spec calls them a small add-on, and `build.md` explains why. A plain link can't send the bearer token and would get 401.

## Assumptions
- I judged the missing web link as acceptable under assumption 10, because none of the ACs needs it.
- I read the green `evidence.json` (fast-tests, pr-gate and holdout) as correct. I did not re-run the tests.
