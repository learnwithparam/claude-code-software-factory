# ILI-107: build

Branch `factory-run-ili-107`, commit `7fd4b58`. No code changed in this round and there is no new commit.

**The `fast-tests` gate is still red. A person needs to look at `factory/tests/stale.test.ts`.**

## Changed (earlier round)

- `services/api/src/routes/issues.ts`: `GET /api/issues/export.csv`, above `GET /:id`.
- `services/api/src/csv.ts`: CSV text with RFC 4180 escaping and CRLF line ends.
- `services/api/tests/export.test.ts`: one test each for AC-1 to AC-4.

## Checks in this round

- `bun test ./services/api`: 26 pass, 0 fail.
- `bun run check lint`: passed.
- `bun run check typecheck`: passed.
- `bun test ./factory/tests/stale.test.ts`: fails, with the same patch error as in `verify.log`.

## Why the gate is red

1. The test builds a temporary repo from the tag `checkpoint/00-start` and runs ILI-115 through the factory there.
2. In the first round there (`round1/verify.log` of that temporary ILI-115 run), `fast-tests` and `pr-gate` passed and `holdout` failed: `HOLDOUT ILI-115 status=FAIL`.
3. The red gate sends the run back to build. The test's build step applies `finished/reference/ILI-115.patch` a second time, which cannot apply. That error is the one reported, and it hides step 2.

## What is known and not known

- The ILI-107 commit changes three files under `services/api`. It changes nothing in `factory/`, `verify/`, `finished/`, `scripts/` or `.ai-sdlc/gates.json`.
- The spec stage recorded the same failing test before any ILI-107 code existed (417 pass, 1 fail).
- Why the ILI-115 holdout fails is not known. I did not read `holdout/`, and I did not investigate further.
- Running `stale.test.ts` runs the ILI-115 holdout inside its temporary repo. I ran that test once to reproduce the failure, and read only the gate status lines.
- No fix was made: it is outside this ticket and its plan, and the test must not be changed to pass. Another build round will not clear it.

## For the person

Find out why the ILI-115 holdout fails against its reference patch on `checkpoint/00-start`. Fix that outside ILI-107, then run verify for ILI-107 again.

## Assumptions

- The spec's assumptions were followed as written.
- The export replies with CSV, although `services/api/CLAUDE.md` says every reply is JSON. The ticket asks for CSV. Errors are still JSON.
- No test covers the bad-filter 400. The plan has one test per AC.
- A failure outside this ticket's files is not for this build to fix.
