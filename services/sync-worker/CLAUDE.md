# The sync worker

The worker reads the outbox table and sends each row to its webhook.
It shares the database file with the api. It runs as its own process.

```bash
bun services/sync-worker/src/main.ts    # ILINEAR_DB picks the file, POLL_MS the wait
```

## Map

- `src/main.ts` is the loop: drain the outbox, wait, drain again until stopped.
- `src/worker.ts` has `drainOnce`: one pass that sends each due row once.
- `src/outbox.ts` reads and updates outbox rows. It has no HTTP code.
- `src/deliver.ts` sends one signed POST. It is the only file with HTTP code.
- `src/backoff.ts` says how long to wait before the next try. Each failure doubles it.

## Rules

- A row goes from pending to sending to sent. A failed send goes back to pending with a later time.
- Claim a row with `claimRow` before you send it. Two workers can read the same due row.
- A send times out after a few seconds. The reason is saved in last_error.
- Sign with `sign` and send `canonicalize` from `services/api/src/webhooks/canonical.ts`.
- Pass `drainOnce` a deliver function in tests. Pass `httpDeliver` a send function to test HTTP.
- The whole worker is high risk in `.ai-sdlc/governance.json`, so a change needs two reviews.
