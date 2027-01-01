# ILI-107: build

Branch `factory-run-ili-107`, commit `7fd4b58`.

## Changed

- `services/api/src/routes/issues.ts`: `GET /api/issues/export.csv`, above `GET /:id`.
- `services/api/src/csv.ts`: CSV text with RFC 4180 escaping and CRLF line ends.
- `services/api/tests/export.test.ts`: one test each for AC-1 to AC-4.

## Checks

- The four new tests failed first on an assertion (expected 200, got 404).
- `bun test ./services/api`: 26 pass, 0 fail.
- `bun run check lint`: passed.
- `bun run check typecheck`: passed.
- The full `bun run check` was not run. The verify stage runs it.

## Assumptions

- The spec's assumptions were followed as written. No new choice came up.
- The export replies with CSV, although `services/api/CLAUDE.md` says every reply is JSON. The ticket asks for CSV. Errors are still JSON. The CLAUDE.md was not changed, since the plan does not name it.
- No test covers the bad-filter 400. The plan has one test per AC.

## Open problem from the spec

- The stop gate ran the fast tests after commit `7fd4b58`: 421 pass, 1 fails, in `factory/tests/stale.test.ts`. `git apply` of `finished/reference/ILI-115.patch` fails there.
- The spec recorded this failure before any ILI-107 code existed (417 pass, 1 fail). The four extra passes match the four new tests.
- None of the files the patch error names is one this commit changed.
- Not fixed: the plan does not name those files, and `factory/**` may need a person. The cause is not confirmed. A person should look at it.

Lead for that person:

- `factory/tests/stale.test.ts` builds its temporary repo from the local tag `checkpoint/00-start` (line 78), not from this branch.
- That tag has no `views.ts`, `Palette.tsx` or `tsconfig.tsbuildinfo`, yet the apply says they already exist.
- Inference, not tested: the build stage ran a second time in the same temporary repo, for example after a red gate, and applied the patch again. If so, the first failure is hidden behind this one.
