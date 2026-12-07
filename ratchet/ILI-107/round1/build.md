# ILI-107 build

## Changes
- `services/api/tests/api.test.ts`: tests for AC-1 to AC-4 plus a 400 on a bad filter (failed first on 404s).
- `services/api/src/csv.ts`: `escapeField` and `toCsv` (CRLF after every row).
- `services/api/src/issues.ts`: `memberNames` maps member ids to names within the workspace.
- `services/api/src/routes/issues.ts`: `GET /export.csv`, registered before `/:id`, same parseFilter and matches as the list route.
- `apps/web/src/api.ts`, `apps/web/src/pages/Board.tsx`: an "Export CSV" button.

## Checks
lint ok, typecheck ok, `bun test ./services/api/tests/api.test.ts` 27 pass. The web app has no unit tests.

## Assumptions
- The spec asked for a plain link. The api needs a bearer header, which a plain link cannot send, so it would get 401. I used a button that fetches with the token and saves a blob.
- The board has no filter control, so the button exports every issue. `downloadIssuesCsv` takes an optional filter for later.
- Spreadsheet formula injection is not guarded, as the spec says. Worth a follow-up ticket.
