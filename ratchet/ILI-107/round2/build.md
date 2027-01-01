# ILI-107 build: no code change, fast-tests is still RED

Branch `factory-run-ili-107r`, head `f0e73eb` (the commit from the last round). Nothing new to commit.

## Why the last round failed

`evidence.json` names `fast-tests`. `bun test` gives 425 pass, 1 fail. The failure is the setup of `factory/tests/stale.test.ts`.

1. The test builds a temporary repo from `checkpoint/00-start` and runs ILI-115 through the factory there.
2. The nested `verify.log` shows fast-tests PASS and pr-gate PASS, then `GATE holdout FAIL: HOLDOUT ILI-115 status=FAIL`.
3. The `git apply` error on `finished/reference/ILI-115.patch` ("already exists") comes after that. My reading is that the factory ran the build stage again and applied the patch twice.

The ILI-107 diff touches none of the inputs that the temporary repo takes from this branch (`verify/`, `gates.json`, `governance.json`, the factory code, the reference patches). The spec stage also reported this failure before any code existed.

So the failure is outside ILI-107 and outside the files the plan names. I did not change it. I do not know why the ILI-115 holdout fails. A missing browser (see below) is one possible cause: `scripts/holdout.ts` runs Playwright for any ticket whose hidden folder has `*.spec.ts` files. I have not checked whether ILI-115 has any, because that means looking in `holdout/`.

The stop gate then blocked once on the same failure. I made no code change in response: I found no fix inside ILI-107, and getting green by editing the test, the reference patch or the gates would only hide the fault.

## Checks on this head

| Check | Result |
| --- | --- |
| `bun run check lint` | pass |
| `bun run check typecheck` | pass |
| `bun test ./services/api/tests/api.test.ts` | 30 pass, 0 fail |
| `bun test` | 425 pass, 1 fail (above) |
| `bun run e2e` | did not run: all 26 tests stop at browser launch, because `chromium_headless_shell-1254` is not installed in `/opt/pw-browsers` |

## Still unverified

- The Export CSV button and its browser test in `e2e/specs/board.spec.ts` have not been seen to pass in this round.
- The gates stop at the first failure, so pr-gate and the ILI-107 holdout did not run in the last round. I did not run the holdout.

## For a person

- Fix or explain the ILI-115 holdout failure in `factory/tests/stale.test.ts`. Until then, another build round on ILI-107 will end RED again.
- Install the Playwright browser, then run `bun run e2e`.

## Assumptions

- A failure that comes from another ticket is reported, not fixed, in this build.
- Plain `bun test` is the command behind `fast-tests`, so I ran it to reproduce the failure. Its `stale.test.ts` runs the ILI-115 holdout inside a temporary repo. I saw only the status line and did not read any hidden test.
- The untracked `f1.log` and `f2.log` in the worktree are not part of this ticket. I left them alone.
