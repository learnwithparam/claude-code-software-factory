# ILI-107r: A CSV title must never run as a spreadsheet formula

## Acceptance

- AC-1: A title that starts with `=`, `+`, `-` or `@` is exported with a `'` in front, so it reads as text. Test: services/api/tests/api.test.ts
- AC-2: A plain title is exported as it is. Test: services/api/tests/api.test.ts

## Non-goals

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

## Plan

1. Test first in `services/api/tests/api.test.ts`: export an issue titled `=1+1` and check that the title cell is `'=1+1`. Repeat for `+`, `-` and `@`. This covers AC-1.
2. Test first in the same file: a plain title, such as `Fix login`, is unchanged. A title with a comma is still quoted. This covers AC-2.
3. Add the guard helper to `services/api/src/csv.ts`. It adds `'` when the first character is `=`, `+`, `-` or `@`.
4. Apply the helper to the title cell only, before `csvCell` runs.
5. Run `bun test ./services/api/tests/api.test.ts`, then `bun run check lint` and `bun run check typecheck`.
6. Run `bun run holdout ILI-107r` and commit on this branch.
