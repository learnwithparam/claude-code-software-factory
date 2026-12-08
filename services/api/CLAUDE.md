# The api

Hono on bun:sqlite. There is no ORM. Start it with `bun run api`.
`src/server.ts` reads ILINEAR_DB for the database file and PORT for the port.
It seeds the database when it is empty.

## Map

- `src/app.ts` builds the app and mounts each route file.
- `src/routes/` has one file per resource. Each one exports a `Hono<AppEnv>` chain.
- `src/env.ts` says what a route can read from the context: the db, the member and the clock.
- `src/auth.ts` turns a bearer token into a member.
- `src/validate.ts` has `jsonBody` and `queryOf`, which check input with a Zod shape.
- `src/db.ts` opens the database and makes the tables. `src/seed.ts` adds demo data.
- `src/issues.ts` reads and writes issues and comments.
- `src/outbox.ts` turns each issue change into outbox rows for the worker.
- `src/webhooks/canonical.ts` makes the canonical body and its signature.
- `src/routes.ts` has the shape of each route and a small typed client.

## Routes

- Mount a new route file in `src/app.ts`, under `/api`.
- Check every body and query with `jsonBody` or `queryOf`. Then trust the parsed value.
- Take shapes from `packages/schema`. Add a shape there when two packages need it.
- Every reply is JSON, errors too. An error is `{ "error": "..." }`, in plain words.
- Send 201 when you make a row, 400 for bad input and 404 when the row is not there.
- The error handler in `src/app.ts` turns a thrown error into a 500. It never sends the stack.

## Workspace scope

Every query takes the workspace id of `context.get("member")`.
A member must never see a row from another workspace.
A row in another workspace gets 404, not 403, so its id does not leak.

## Data

- Write SQL by hand with `?` or `$name` params. Never glue values into SQL.
- Columns are snake case. A `...FromRow` function maps a row to camel case.
- Wrap more than one write in `db.transaction(...)`. An issue change and its outbox rows go in one.
- Never call the network inside a transaction.
- Ids are a short prefix and a UUID, like `iss-` or `out-`. Issue keys are the workspace slug and a number, like ACME-1.
- Store time as an ISO string in UTC. Get the time from `context.get("now")()`, so tests can fix the clock.

## Webhooks

The worker signs the canonical body from `src/webhooks/canonical.ts`.
The header is `x-ilinear-signature`, the hex HMAC SHA-256, with no prefix.
Receivers depend on this form byte for byte. Do not change it without a ticket.

## Watch for

- `src/filter.ts` is a small copy of `packages/filter`. They do not agree on case in contains.
- `src/logger.ts` writes a line per request only when DEBUG is 1.
- `src/secrets/`, `src/auth.ts` and `src/db.ts` are high risk. See `.ai-sdlc/governance.json`.
- Tests use `freshApp` and `call` from `tests/helpers.ts`.
