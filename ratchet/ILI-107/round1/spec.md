# ILI-107: Export filtered issues to CSV

## Acceptance

- AC-1: The CSV has a header row: key, title, state, priority, assignee, estimate. The assignee column holds the person's name, not their id Test: services/api/tests/api.test.ts
- AC-2: Only issues that match the filter are in the file Test: services/api/tests/api.test.ts
- AC-3: Commas, quotes and new lines inside a title are escaped Test: services/api/tests/api.test.ts
- AC-4: Issues from another workspace never appear Test: services/api/tests/api.test.ts

## Non-goals

- No formula-injection escaping for titles starting with `=`, `+`, `-` or `@`. That is ILI-107r.
- No new filter controls on the board, and no server-side filtering for the board itself.
- No extra columns, column picker, pagination or other formats.
- No change to `GET /api/issues`, `services/api/src/filter.ts`, `packages/filter`, auth or the database.
- No new dependency.

## Assumptions

Nobody could answer in this run, so each open choice has the suggested answer.

- Which filter parameter? The same optional `filter` JSON string as `GET /api/issues`, with the same matching and 400 errors. No filter exports every issue in the workspace.
- What is "the board's current filter"? The All issues / Assigned to me switch. All sends no filter. Mine sends `{"field":"assigneeId","op":"eq","value":<viewer id>}`.
- Is the web button in scope? Yes: one "Export CSV" button in the board header, although no AC covers it.
- How does the browser download it? The api needs a bearer token, so a plain link would get no token. `apps/web/src/api.ts` fetches the text and the board saves it as a file.
- Unassigned issue or null estimate? An empty cell. An assignee not found in this workspace also gives an empty cell.
- State and priority? Stored values such as `todo` and `high`, not display labels.
- Row order? By issue number, as `listIssues` returns them.
- Escaping? A field with a comma, quote, CR or LF is quoted, and inner quotes are doubled. This applies to every column, including assignee names.
- Line endings and encoding? CRLF after each row, UTF-8 without a BOM. The header appears even with no matches.
- Response headers? `text/csv; charset=utf-8` and `Content-Disposition: attachment; filename="ilinear-issues.csv"`. Errors stay JSON.
- May guests export? Yes, any member who can list issues can export them.

## Plan

1. Add failing tests for AC-1 to AC-4 to `services/api/tests/api.test.ts`. Use `freshApp` and `app.request`, since the `call` helper only reads JSON.
2. Add `services/api/src/csv.ts` to escape fields and build the header and rows.
3. Add `GET /export.csv` in `services/api/src/routes/issues.ts`, before `/:id`. Reuse `parseFilter`, `matches` and `listIssues`, and look up member names by the caller's workspace id.
4. Add an export call to `apps/web/src/api.ts` that keeps the token and error handling and reads the reply as text.
5. Add the "Export CSV" button to `apps/web/src/pages/Board.tsx`, passing the scope filter and showing a role="alert" message if it fails. Add a browser test for the download to `e2e/specs/board.spec.ts`.
6. Run `bun run check lint`, `bun run check typecheck`, `bun test ./services/api/tests/api.test.ts` and `bun run e2e`.

## Notes

- **The fast tests still fail and this is not resolved.** The stop gate reported 417 passed and 1 failed on all three runs, in `factory/tests/stale.test.ts`, because `finished/reference/ILI-115.patch` does not apply.
- I changed no files. This stage only writes the spec, and the failure is in the ILI-115 reference patch step, outside ILI-107.
- A person needs to fix it before the build can rely on a green test run. Start by checking the working tree against that patch: some "already exists" errors suggest that part of it is already applied, but I have not verified this.
