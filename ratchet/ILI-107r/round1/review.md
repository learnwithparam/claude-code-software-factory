## Review of ILI-107r

### Problems that would break behaviour, leak data or break a rule
None found.

- **AC-1** is covered. `guardFormula` in `services/api/src/csv.ts:66` puts a `'` in front of a title that starts with `=`, `+`, `-` or `@`. The route calls it on the title before `toCsv` does the quoting (`services/api/src/routes/issues.ts:127`). So `=1,2` comes out as `"'=1,2"`.
- `services/api/tests/csv-formula.test.ts:245-256` has four tests, one per lead character, plus the comma case. Each would fail without the guard.
- **AC-2** is covered. The plain-title test (`csv-formula.test.ts:258`) checks the title is unchanged and that no `'Plain` appears.
- No test was weakened or deleted. The `api.test.ts` changes only add tests.
- No secret was added. The new route reads its query through `queryOf(ListQuery)` and `parseFilter`.
- The route reads the workspace from `context.get("member")`, and the AC-4 test checks that rows from another workspace never appear.
- I did not run the tests. The evidence file reports GREEN for test-lock, fast-tests, pr-gate and holdout.

### Assumptions
- **Scope.** The ticket is blocked by ILI-107, but the diff against the base `9c17890` adds the whole export. That covers the route, `csv.ts`, `memberNames`, the web download button and the ILI-107 tests, not only the formula guard. I treated this as the base lacking ILI-107, so the guard had nothing to attach to. If ILI-107 is meant to land separately, this diff overlaps it and the two will conflict at merge.
- **Title only.** The guard covers the title column. The `assignee` column is a member name that a user may control. The ticket names only the title, so I left it.

### Small notes
- `csv.ts:67` does not guard a title that starts with a tab or a carriage return. Some spreadsheets treat those as formula starts too, but the ticket lists only four characters.
- A legitimate title such as `-5 users` is exported as `'-5 users`. That follows AC-1 as written.
- `apps/web/src/api.ts:16` reads `body?.error` from an untyped `json()` result. It works, but a `z` parse or a type guard would be tidier.
- The new web button in `Board.tsx:43` has no test. It is outside the ticket's acceptance lines.

VERDICT: clean
