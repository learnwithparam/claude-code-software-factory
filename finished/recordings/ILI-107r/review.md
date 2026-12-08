**Ticket:** ILI-107r
**Diff:** `.ai-sdlc/runs/ILI-107r/change.diff`
**Evidence:** GREEN. The gates test-lock, fast-tests, pr-gate and holdout all passed. I did not re-run them.

## Acceptance check

- **AC-1** (a leading `=`, `+`, `-` or `@` gets a `'` in front): `guardFormula` in `services/api/src/csv.ts:11` adds the quote, and `services/api/src/routes/issues.ts:84` applies it to the title before `toCsv` quotes the cell.
  - The loop test in `csv-export.test.ts` covers all four characters. It would fail without the change, because the cell would start with `=1+1` and not `'=1+1`.
  - A fifth test, `'=a,"b"'`, checks that the quote goes on before CSV quoting.
- **AC-2** (a plain title is exported as it is): the two tests "Fix login" and "Fix log-in" cover it. They also show that a dash in the middle is left alone.

## Scope, tests and security

- **Scope:** the diff touches only `csv.ts`, `routes/issues.ts` and one new test file. It changes nothing else.
- **Tests:** none were weakened or deleted. The only test change is the new file.
- **Security:** the diff adds no secret, no input that skips the schema and no route that skips the role check. The route's auth handling is unchanged.

## Problems

None that would break behaviour, leak data or break a rule.

## Notes

1. Only the title is guarded, which matches the ticket. Other exported text columns, such as the assignee name, are not guarded. A name that starts with `=` would still run as a formula, so a follow-up ticket may be worth opening.
2. The guard does not cover a leading tab or carriage return, which some spreadsheets also treat as formula triggers. The ticket lists only four characters, so this is fine for now.
3. `guardFormula` is exported but has no direct unit test. It is tested only through the route, which is enough for the acceptance lines.

## Assumptions

- A title like `-5` or `-note` also gets the quote. The ticket says any title starting with `-`, so I read it that way.
- Guarding only the title column is the intended scope.

VERDICT: clean
