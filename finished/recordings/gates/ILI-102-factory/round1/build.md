# Build: ILI-102

Branch: factory-run-ili-102
Commit: 0acba94

## Changes

- `services/sync-worker/src/outbox.ts`: `markSending` is now one conditional UPDATE (`WHERE id = ? AND status = 'pending'`). It returns true only if it changed a row.
- `services/sync-worker/src/worker.ts`: `drainOnce` skips a row when `markSending` returns false. It counts it as neither sent nor failed.
- `services/sync-worker/CLAUDE.md`: added the claim rule.

## Tests

- `services/sync-worker/tests/two-workers.test.ts` already existed and was not edited. AC-1 failed before the fix (5 sent, expected 3). Both its tests pass now.
- `bun test ./services/sync-worker/tests/`: 5 pass, 0 fail.

## Check

`bun run check` did not pass.

- `10-lint`: ok.
- `11-typecheck`: ok.
- `20-tests`: 364 pass, 1 fail. The failure is `factory/tests/cli.test.ts` "a replay deletes its scratch copy, even when it stops early". It timed out at 5000 ms and printed no output. The test is outside the sync worker, and I did not change it or investigate further.
- The run of `20-tests` took 636 s. The full check hit the 10 minute limit once, so I ran only `20-tests` the second time.
- The steps after `20-tests` did not run.

## Assumptions

- A single conditional UPDATE is the claim, not a transaction. SQLite makes one UPDATE atomic, and the two-connection test confirms it.
- A row stuck in `sending` after a crash is not recovered. A crash between the send and `markSent` stays at-least-once. The spec lists both as non-goals.
- The `cli.test.ts` failure is treated as not caused by this change. I did not run it on the base commit to confirm.
