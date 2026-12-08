# ILI-107 build

## Changes

- `services/api/src/csv.ts` (new): `csvField` and `csvText`, RFC 4180 with CRLF.
- `services/api/src/issues.ts`: `memberNames` maps member id to name for a workspace.
- `services/api/src/routes/issues.ts`: `GET /export.csv`, placed before `/:id`. It uses the list route's filter parsing and error text, and lists issues by `member.workspaceId`.
- `services/api/tests/export.test.ts` (new): one test per AC, plus an empty-result case and an invalid-filter 400 case. They failed on assertions before the code.

## Results

- `bun test ./services/api/tests`: 28 pass.
- `bun run check lint`: ok.
- `bun run check typecheck`: ok.

## Assumptions

- Every assumption in spec.md was followed as written, including the two response headers.
- A member id with no match in the workspace's members gives an empty assignee cell.
- Tests read the response with `app.request` directly, because `call` parses JSON.
- `holdout/` was not read.
