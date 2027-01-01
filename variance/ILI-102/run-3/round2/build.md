# ILI-102 build

Branch: `factory-run-ili-102`
Commit: `7927fdb` (unchanged, no new code this round)

**The fix is done, but the `fast-tests` gate stays RED. A person needs to look.**

## Change

- `services/sync-worker/src/outbox.ts`: `claimRow` claims a row with one conditional `UPDATE ... RETURNING *`.
- `services/sync-worker/src/worker.ts`: `drainOnce` claims each due row, skips it if the claim returns nothing, and delivers and retries the claimed row.

## Checks this round

- `bun install --frozen-lockfile`: no changes.
- `bun run check lint`: passed.
- `bun run check typecheck`: passed.
- `bun test ./services/sync-worker`: 5 pass, 0 fail.
- `bun test ./factory/tests/stale.test.ts`: fails as in the last round (0 pass, 1 fail).
- Not run: full `bun run check`, and a run with two real worker processes.

## Why the last round failed

The one failing test in `verify.log` is `factory/tests/stale.test.ts` (417 pass, 1 fail).

- The test runs ILI-115 through the factory in a temp repo built from `checkpoint/00-start`.
- The temp repo's `verify.log` (`/tmp/stale-28X5XL/`) shows `fast-tests` PASS, `pr-gate` PASS, then `holdout` FAIL for ILI-115.
- The `git apply ... patch does not apply` error comes after that. My inference: the failed gate sends the run back to build, which applies the same patch to a tree that already has it.
- Why the ILI-115 holdout fails is not known. I did not look, because that means reading holdout material.
- The test does not use this branch's sync-worker change: its tree comes from the tag, plus `verify/` and two `.ai-sdlc` config files, none of which this branch changed. The spec stage also recorded a failure in this file before the fix.

## For a person

- Run the ILI-115 holdout against its reference patch and see why it fails. Until that is fixed, this gate will likely stay RED for any ticket, so another build round will not help.
- `finished/reference/ILI-115.patch` includes `tsconfig.tsbuildinfo`, which looks like a build output that should not be there.
- Running `stale.test.ts` runs the holdout gate inside its temp repo. I ran that test once and saw only the gate's PASS/FAIL line. I did not run `bun run holdout` or read `holdout/`.

## Assumptions

- The spec's assumptions are followed as written.
- `factory/`, `finished/` and `holdout/` are outside this ticket's plan, so I changed nothing there.
- No test was added or changed. `two-workers.test.ts` already covers both acceptance lines.
- A row left in `sending` by a crashed worker is still never sent again (a non-goal in the spec).

## Notes for review

- The whole worker is high risk, so this needs two reviews.
- `factory-a.log` and `factory-b.log` are untracked and not committed.
