# ILI-107 build

## Done

- Added `GET /api/issues/export.csv` in `services/api/src/routes/issues.ts`, registered before `/:id`. It reuses `parseFilter`, `listIssues` and `matches`. It adds `csvField` and `toCsv` (RFC 4180, CRLF) in the same file.
- Added `services/api/tests/issues-export.test.ts` with one test per AC, plus a malformed-filter test. All five failed on assertions before the code, and pass now.
- `bun run check`: all 18 passed.

## Assumptions

- Spec assumptions 1–9 and 12–13 were followed as written.
- Plan steps 4 and 5 (web `exportUrl` helper and "Download CSV" link) were not built. The spec calls them a small add-on. The Board has no filter state. A plain link also cannot send the bearer token that `api.ts` adds, so it would get 401. A working link needs a fetch-and-download step. That is a separate choice, so I left it out.
- Assignee names come from a members query in the route for the caller's workspace. No new function was added to `issues.ts`.

## Risks for review

- Formula injection (a title starting with `=`) is not guarded, as spec assumption 12 says.
