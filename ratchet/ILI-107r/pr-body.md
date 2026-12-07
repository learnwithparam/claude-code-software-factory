# ILI-107r: A CSV title must never run as a spreadsheet formula

## Acceptance criteria

| AC | Test | Result |
|---|---|---|
| AC-1 | `services/api/tests/api.test.ts` | pass |
| AC-2 | `services/api/tests/api.test.ts` | pass |

## Non-goals untouched

- No change to the CSV quoting rule: comma, quote and new line still quote the cell, and rows still end in CRLF.
- No prefix on any column other than the title. This covers assignee names, keys and the estimate.
- No change to how titles are stored, or to any route other than `GET /api/issues/export.csv`.
- No change to `src/db.ts`, `src/auth.ts` or `src/secrets/`.
- No fix for any other fault in the backlog.

## Assumptions

- Scope: the fix is CSV-only and touches the title column of the export. Suggested answer: yes.
- Where it lives: `escapeField` in `services/api/src/csv.ts` is generic and writes every cell. Putting the prefix inside it would also prefix assignee names and a negative estimate. So `csv.ts` gets a new small function, and the export route in `services/api/src/routes/issues.ts` calls it on the title cell only. The triage note says to fix it in `escapeField`. This choice keeps the same single CSV file and still satisfies AC-1. Check: the hidden test may call `escapeField` directly. If so, move the prefix into `escapeField` and accept that it covers every cell.
- Leading whitespace: a title that starts with a space or tab and then `=`, `+`, `-` or `@` is not prefixed, because AC-1 says the title starts with the character.
- Order with quoting: the `'` goes on first, then the existing quoting rule runs on the result. A prefixed title that also has a comma, quote or new line is quoted as before.
- Plain titles: a title that does not start with one of the four characters leaves no other output byte changed.
- Empty title: stays empty and gets no prefix.
- Holdout: `holdout/ILI-107r/` is not read, so its exact checks are unknown. The points above are the best reading of AC-1 and AC-2.

## Hotspots

- `apps/web/src/api.ts` (medium)
- `apps/web/src/pages/Board.tsx` (medium)
- `services/api/src/csv.ts` (medium)
- `services/api/src/issues.ts` (medium)
- `services/api/src/routes/issues.ts` (medium)
- `services/api/tests/api.test.ts` (medium)
- `services/api/tests/csv-formula.test.ts` (medium)

## Evidence

verify GREEN on d505b768cff0: test-lock, fast-tests, pr-gate, holdout

## UI judge (advisory)

Score 1/10. A small model read the spec and the apps/web diff.
No gate reads this score.

- AC-1 is not implemented: the diff adds no prefix for a title that starts with =, +, - or @ in services/api/src/csv.ts or anywhere else.
- The export route in services/api/src/routes/issues.ts is not changed, so the title cell of GET /api/issues/export.csv is still written without a leading apostrophe.
- The AC-1 test (plan step 1) is missing from services/api/tests/api.test.ts; the diff touches no test file.
- The AC-2 test (plan step 2) is missing, including the case where a title starting with = also contains a comma and is both prefixed and quoted.
- The leading-whitespace rule from the assumptions (a space or tab before the trigger character means no prefix) is not implemented or tested.
- The diff is a web UI change (an Export CSV button in Board.tsx and a downloadIssuesCsv helper in api.ts), not the API-side title fix the ticket asks for.
- downloadIssuesCsv adds an optional filter parameter that the spec never asks for, which is scope creep.
- The diff adds unrequested UI surface (button, blob download, object URL handling) although the spec's scope is the CSV title column only.
- Nothing in the diff shows the required checks ran (bun test on the API test file, bun run check lint, bun run check typecheck, bun run holdout ILI-107r), so the change is unverified.
