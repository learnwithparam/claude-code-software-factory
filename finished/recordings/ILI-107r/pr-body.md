# ILI-107r: A CSV title must never run as a spreadsheet formula

## Acceptance criteria

| AC | Test | Result |
|---|---|---|
| AC-1 | `services/api/tests/api.test.ts` | pass |
| AC-2 | `services/api/tests/api.test.ts` | pass |

## Non-goals untouched

- No guard on any other column (key, state, assignee and so on).
- No change to the CSV quoting rules for commas, quotes and new lines.
- No new route, no new dependency and no schema change.
- No change to how titles are stored. Only the exported text changes.
- No change to `holdout/`.

## Assumptions

- Q: Should the guard cover every CSV cell or only the title? Suggested: only the title, as AC-1 says.
- Q: Should a title that starts with a tab or carriage return also get a `'`? Suggested: no. Only `=`, `+`, `-` and `@` count.
- Q: Should the `'` go in before or after the CSV escaping? Suggested: before. The `'` goes on the raw title, then the normal quoting runs. A title like `=a,"b"` becomes `"'=a,""b"""`.
- Q: Where does the guard live? Suggested: a small exported helper in `services/api/src/csv.ts`. The code that builds the export rows calls it on the title only. `toCsv` stays generic, because other cells, such as a negative number, must not change.
- Only a title whose first character is one of the four triggers is changed. A `-` in the middle of a title is left alone.
- An empty title and a `null` cell are left as they are.
- The export route calls `toCsv`. I did not read it. The build should find the caller and apply the guard to the title there.

## Hotspots

- `services/api/src/csv.ts` (medium)
- `services/api/src/routes/issues.ts` (medium)
- `services/api/tests/csv-export.test.ts` (medium)

## Evidence

verify GREEN on fda922ba23ab: test-lock, fast-tests, pr-gate, holdout
