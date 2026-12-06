# CLAUDE.md for iLinear

Read this whole file before you change code. It is long. Most of it still holds.

iLinear is a small issue tracker. It has a board, a list, cycles and webhooks.
This repo also holds the course that builds a factory around it.

## The stack

- Bun runs everything. Use `bun`, never npm, yarn or pnpm.
- The api is Hono on top of bun:sqlite. It lives in `services/api`.
- The sync worker sends webhooks. It lives in `services/sync-worker`.
- The web app is Vite and React. It lives in `apps/web`.
- The shared shapes are Zod. They live in `packages/schema`.
- The filter language lives in `packages/filter`.
- The Rust crate lives in `crates/ilinear-engine`.
- Biome lints and formats. TypeScript checks types.

## Commands

```bash
bun install            # install every workspace
bun run check          # every check, in order
bun run lint           # biome only
bun run typecheck      # tsc -b
bun test               # every unit test
bun run api            # the api on its port
bun run web            # the web app with Vite
bun run doctor         # is this machine ready
cargo test --manifest-path crates/ilinear-engine/Cargo.toml
```

Run `bun run check` before you say you are done.
Run `bun run check` before you commit.
Run `bun run check` before you push.

## Repo map

```text
apps/web/                 Vite + React board and list
  src/main.tsx            mounts the app
  src/board/              the board view and drag code
  src/list/               the list view and filter bar
  src/api.ts              the fetch helpers
services/api/             Hono api on bun:sqlite
  src/server.ts           starts the server
  src/app.ts              builds the Hono app and its routes
  src/db.ts               opens the database and runs migrations
  src/routes/             one file per resource
  src/cycles/velocity.ts  cycle velocity math
  src/webhooks/           webhook signing helpers
  src/secrets/            reads secrets from the env
services/sync-worker/     sends webhook deliveries from the outbox
  src/worker.ts           the loop
  src/send.ts             one HTTP send
packages/schema/          Zod shapes shared by all three
packages/filter/          the filter parser and evaluator
crates/ilinear-engine/    Rust ports of hot code paths
backlog/                  tickets, one file each
docs/                     pages for learners and for us
scripts/                  checks, the doctor and helpers
```

## General rules

- Keep each change small. One idea per commit.
- Write whole-word names. No `e`, `i`, `res`, `req`, `cb` or `ctx`.
- Keep lines under 101 characters.
- Use double quotes and trailing commas. Biome does this for you.
- Do not use `any`. Use `unknown` and narrow it.
- Prefer a plain function to a class.
- Keep a function short. Split it when it does two jobs.
- Name files in kebab case, except React parts.
- Put a short comment at the top of each file. Say what it is for.
- Do not leave old code in comments. Git keeps it.
- Do not add a dependency without a reason in the commit message.
- Keep imports sorted. Biome sorts them.
- Use `node:` for Node built ins, like `node:fs`.

## Formatting

Biome owns formatting. Do not fight it.

- Width is 100.
- Indent is two spaces.
- Double quotes.
- Trailing commas everywhere.
- Semicolons on.

If Biome and this file disagree, Biome wins.

Some old files use single quotes. Leave them as they are unless you touch the file.

## TypeScript rules

- Strict mode is on. Keep it on.
- Turn on `noUncheckedIndexedAccess` in new packages.
- Prefer `type` to `interface`.
- Export types from `packages/schema`, not from the app.
- Infer types from Zod with `z.infer`.
- Do not cast with `as` unless you checked the shape.
- Return early. Avoid deep nesting.
- Keep cognitive complexity at 12 or under.

For example, this is how we infer a type:

```ts
import { z } from "zod";

export const Label = z.object({
  id: z.string(),
  workspaceId: z.string(),
  name: z.string().min(1).max(40),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
});

export type Label = z.infer<typeof Label>;
```

## The schema package

`packages/schema` holds the shapes that cross a process line.
The api, the worker and the web app import from it.

- Add a new shape here when two packages need it.
- Keep one shape per concept.
- Name the shape in PascalCase, like `Issue` or `Cycle`.
- Add a short comment above each shape.
- Use `z.enum` for fixed lists, like priority and state.
- Keep enum values in snake case, like `in_progress`.
- Do not put database code here.
- Do not put HTTP code here.

When you add a field, add it to the shape first. Then fix the type errors that show up.

Old decision: we tried io-ts here once. We moved to Zod. Do not bring io-ts back.

Old decision: we tried one shape file per entity. It made imports long. We went back to one file.

## The api

The api is Hono. The database is bun:sqlite. There is no ORM.

### Routes

- Put each resource in its own file under `src/routes/`.
- Mount each route file in `src/app.ts`.
- Use plural nouns in paths, like `/api/issues`.
- Use `GET` to read, `POST` to make, `PATCH` to change and `DELETE` to remove.
- Return JSON for every route, even errors.
- Return `201` when you make a row.
- Return `204` when you delete a row.
- Return `404` when the row is not there.
- Return `400` when the body does not parse.
- Parse every body with the Zod shape from `packages/schema`.

For example, a route file looks like this:

```ts
// Labels: list, make and remove the labels of a workspace.
import { Hono } from "hono";
import { Label } from "@ilinear/schema";
import type { Database } from "bun:sqlite";

export function labelRoutes(db: Database) {
  const routes = new Hono();

  routes.get("/", (context) => {
    const rows = db.query("SELECT * FROM labels ORDER BY name").all();
    return context.json(rows);
  });

  routes.post("/", async (context) => {
    const parsed = Label.omit({ id: true }).safeParse(await context.req.json());
    if (!parsed.success) return context.json({ error: parsed.error.message }, 400);
    const id = crypto.randomUUID();
    db.query("INSERT INTO labels (id, workspace_id, name, color) VALUES (?, ?, ?, ?)").run(
      id,
      parsed.data.workspaceId,
      parsed.data.name,
      parsed.data.color,
    );
    return context.json({ id, ...parsed.data }, 201);
  });

  routes.delete("/:id", (context) => {
    db.query("DELETE FROM labels WHERE id = ?").run(context.req.param("id"));
    return context.body(null, 204);
  });

  return routes;
}
```

### Errors

- Throw an `HTTPException` from Hono for known errors.
- Let the error handler in `src/app.ts` turn it into JSON.
- The error body is `{ "error": "..." }`.
- Do not send a stack trace to the client.
- Log the stack trace on the server.

Old rule: errors used to be `{ "message": "..." }`. Some tests still read `message`. New code uses `error`.

### Database

- bun:sqlite is sync. Do not wrap it in a promise.
- Use `db.query(...)` with `?` params. Never build SQL with string glue.
- Keep column names in snake case.
- Map snake case to camel case at the edge of the route.
- Put each migration in `src/migrations/` as a numbered SQL file.
- Never edit a migration that has shipped. Add a new one.
- Run migrations on start, in `src/db.ts`.
- Use WAL mode. It is set in `src/db.ts`.
- Use `:memory:` in tests.

For example, a migration file looks like this:

```sql
-- 0007_labels.sql: labels belong to a workspace and can tag many issues.
CREATE TABLE labels (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id),
  name TEXT NOT NULL,
  color TEXT NOT NULL
);

CREATE TABLE issue_labels (
  issue_id TEXT NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
  label_id TEXT NOT NULL REFERENCES labels(id) ON DELETE CASCADE,
  PRIMARY KEY (issue_id, label_id)
);

CREATE INDEX labels_workspace ON labels(workspace_id);
```

Old decision: we tried Drizzle for a while. It hid the SQL. We went back to plain SQL.

Old decision: we tried Postgres in dev. It made setup slow. SQLite stays.

### Transactions

- Use `db.transaction(...)` when you write more than one row.
- Keep a transaction short.
- Do not call the network inside a transaction.

### Ids

- Ids are UUIDs from `crypto.randomUUID()`.
- Issue keys are the team prefix and a number, like `ILI-42`.
- Never reuse a key, even after a delete.

### Time

- Store time as ISO strings in UTC.
- Use `new Date().toISOString()`.
- Do not store local time.
- Show local time in the web app only.

### Pagination

- Lists take `limit` and `cursor`.
- The default limit is 50.
- The cursor is the id of the last row.
- Return `nextCursor` as null at the end.

Some old routes use `page` and `perPage`. Leave them. New routes use the cursor.

### Validation

- Parse with Zod at the edge.
- Trust the parsed value inside.
- Do not parse twice.
- Use `safeParse` in routes. Use `parse` in scripts.

### Hono middleware

- Put shared middleware in `src/middleware/`.
- Mount it in `src/app.ts`, before the routes.
- Keep each middleware to one job.

### Config

- Read config from the env in one place, `src/config.ts`.
- Give every value a safe default for dev.
- Do not read `process.env` all over the code.
- Use `Bun.env` or `process.env`. Both work. Pick one per file.

### Secrets

- Secrets come from the env. `src/secrets/index.ts` reads them.
- Never commit a real secret.
- Never commit a `.env` file.
- Test secrets are joined at run time, so no whole key sits in a file.

### Logging

- Use `console.log` for now. We may add a logger later.
- Log one line per request in dev.
- Prefix worker lines with `[worker]`.
- Prefix api lines with `[api]`.

Old decision: we tried pino. It was too much for a small app. We may try it again.

## The sync worker

The worker reads the outbox and sends webhooks.

- It runs as its own process. Start it with `bun services/sync-worker/src/worker.ts`.
- It shares the SQLite file with the api.
- It reads rows from the `outbox` table.
- It sends each row as a POST to the webhook URL.
- It signs the body with HMAC SHA-256.
- It marks the row sent when the POST returns 2xx.
- It retries a row that fails.
- It sleeps a short time when the outbox is empty.

For example, the loop looks like this:

```ts
// The worker loop: read some outbox rows, send each one, mark the result.
import { openDatabase } from "./db";
import { send } from "./send";

const db = openDatabase();

async function tick() {
  const rows = db
    .query("SELECT * FROM outbox WHERE sent_at IS NULL ORDER BY created_at LIMIT 20")
    .all() as OutboxRow[];
  for (const row of rows) {
    const result = await send(row);
    if (result.ok) {
      db.query("UPDATE outbox SET sent_at = ? WHERE id = ?").run(new Date().toISOString(), row.id);
    } else {
      db.query("UPDATE outbox SET attempts = attempts + 1 WHERE id = ?").run(row.id);
    }
  }
}

while (true) {
  await tick();
  await Bun.sleep(500);
}
```

- Keep `send.ts` free of database code.
- Keep `worker.ts` free of HTTP code.
- Time out a send after a few seconds.
- Log each failed send with the row id.

Old decision: we tried Redis for the queue. It was one more thing to run. The outbox table stays.

Old decision: we tried BullMQ. Same reason. Removed.

## Webhooks

- A webhook has a URL and a signing secret.
- The worker signs the raw body.
- The header is `X-ILinear-Signature`.
- The value is `sha256=` and the hex digest.
- Send the body as JSON with sorted keys.
- The canonical form lives in `services/api/src/webhooks/canonical.ts`.
- Keep the canonical form stable. Receivers depend on it.

## The web app

The web app is Vite and React. It talks to the api over HTTP.

### Structure

- One folder per view, like `src/board/` and `src/list/`.
- One React part per file.
- Name React files in PascalCase, like `IssueCard.tsx`.
- Keep hooks in `src/hooks/`.
- Keep fetch helpers in `src/api.ts`.
- Keep styles next to the part that uses them.

### React rules

- Use function parts. No class parts.
- Use hooks for state.
- Keep state as close to its use as you can.
- Lift state only when two parts need it.
- Do not use `useEffect` to copy props into state.
- Give every list item a stable `key`. Use the issue id.
- Do not use the array index as a key.
- Prefer a small part to a long one.

For example, a card looks like this:

```tsx
// One issue on the board: its key, title and priority dot.
import type { Issue } from "@ilinear/schema";
import { PriorityDot } from "./PriorityDot";

type Props = { issue: Issue; onOpen: (id: string) => void };

export function IssueCard({ issue, onOpen }: Props) {
  return (
    <button type="button" className="issue-card" onClick={() => onOpen(issue.id)}>
      <span className="issue-key">{issue.key}</span>
      <span className="issue-title">{issue.title}</span>
      <PriorityDot priority={issue.priority} />
    </button>
  );
}
```

### Data

- Fetch through `src/api.ts`. Do not call `fetch` in a part.
- Parse each answer with the Zod shape.
- Show a loading state.
- Show an error state with a retry button.
- Do not add a data library yet. We may add TanStack Query later.

Old decision: we tried Redux. It was heavy for this app. Do not add it back.

Old decision: we tried SWR. We took it out when we moved to plain hooks.

### Styling

- Use plain CSS files.
- Use CSS variables for colors.
- Do not add Tailwind.
- Keep class names in kebab case.
- Use the colors in `src/theme.css`.

Some newer parts use Tailwind classes. That was a test. New code uses plain CSS.

### Drag and drop

- The board uses the native drag events.
- Do not add a drag library.
- Send a `PATCH` when a card lands in a new column.
- Move the card in the UI before the api answers.
- Move it back if the api fails.

### Accessibility

- Every button has a label.
- Every input has a label.
- Every image has `alt` text.
- Keyboard users can reach every control.
- Focus moves to the dialog when it opens.
- Escape closes a dialog.

## The filter package

`packages/filter` parses and runs the filter language.

- The parser turns text into a tree.
- The evaluator runs the tree on one issue.
- Keep the parser and evaluator in separate files.
- Keep both pure. No IO.
- Each operator has a test.

For example, these are filters a user can type:

```text
priority:high state:todo
priority:urgent or priority:high
assignee:me -state:done
label:bug cycle:current
title:"drag feels slow"
```

- Unknown keys are an error, not a silent pass.
- Keys are not case sensitive. Values are.
- A bare word matches the title.

Old decision: we tried a PEG parser. It was hard to read. We wrote it by hand.

## The Rust crate

`crates/ilinear-engine` holds Rust ports of hot code paths.

- Use stable Rust. Install it with rustup.
- Run `cargo fmt` before you commit.
- Run `cargo clippy` and fix every warning.
- Run `cargo test` in the crate.
- Keep `unsafe` out.
- Return `Result` for anything that can fail.
- Do not `unwrap()` outside tests.
- Use `serde` for JSON.
- Name modules in snake case.
- Each port has a parity test against the TypeScript code.

For example, a parity test looks like this:

```rust
// Parity: the Rust evaluator agrees with the TypeScript one on the shared cases.
use ilinear_engine::filter::{evaluate, parse};

#[test]
fn shared_cases_agree() {
    let cases = include_str!("../../../packages/filter/cases.json");
    let cases: Vec<Case> = serde_json::from_str(cases).expect("cases parse");
    for case in cases {
        let tree = parse(&case.filter).expect("filter parses");
        assert_eq!(evaluate(&tree, &case.issue), case.expected, "{}", case.filter);
    }
}
```

- Keep the crate free of network code.
- Keep it free of database code.
- The TypeScript code stays the source of truth until a port is done.

Old decision: we tried napi bindings. The build was slow in CI. We call the crate as a CLI for now.

Old decision: we tried WASM. Same reason. We may try it again.

## Tests

- Use `bun:test`. Do not add Jest or Vitest.
- Put tests next to the code as `*.test.ts`, or in a `tests/` folder.
- One behavior per test.
- Name a test with what it proves, like "a done issue leaves the board".
- Use a real `:memory:` database. Do not mock bun:sqlite.
- Use the real Hono app with `app.request(...)`.
- Do not mock `fetch` in api tests. Start a small server.
- Never use `.skip`, `.only` or `.todo` in a commit.
- Never sleep for a fixed time in a test. Wait for the thing you need.
- Keep each test under a second.

For example, an api test looks like this:

```ts
// Labels: a made label shows up in the list, and a bad color is refused.
import { describe, expect, test } from "bun:test";
import { buildApp } from "../src/app";
import { openDatabase } from "../src/db";

describe("labels", () => {
  test("a made label shows up in the list", async () => {
    const app = buildApp(openDatabase(":memory:"));
    const body = { workspaceId: "ws_demo", name: "bug", color: "#ff0000" };
    const made = await app.request("/api/labels", { method: "POST", body: JSON.stringify(body) });
    expect(made.status).toBe(201);
    const list = await (await app.request("/api/labels")).json();
    expect(list.map((label: { name: string }) => label.name)).toEqual(["bug"]);
  });

  test("a bad color is refused", async () => {
    const app = buildApp(openDatabase(":memory:"));
    const body = { workspaceId: "ws_demo", name: "bug", color: "red" };
    const made = await app.request("/api/labels", { method: "POST", body: JSON.stringify(body) });
    expect(made.status).toBe(400);
  });
});
```

### Web tests

- Test React parts with real DOM events.
- Prefer a test that clicks like a user.
- Do not test class names.
- Do not snapshot whole pages.

### End to end tests

- Playwright lives in `e2e/`.
- Run it with `bun run e2e`.
- Start the real api and the real web app.
- Do not mock the network with `page.route`.
- Do not use `waitForTimeout`. Wait for text or a role.
- Seed data through the api, not the database.

### Rust tests

- Unit tests sit in the same file under `mod tests`.
- Parity tests sit in `tests/`.
- Never mark a test `#[ignore]` in a commit.

### Coverage

- We do not chase a coverage number.
- Each bug fix comes with a test that failed before the fix.

Old rule: we used to need 80 percent coverage. We dropped it. Some old docs still say it.

## Lint

- Biome is the linter. Do not add ESLint.
- Do not add Prettier.
- Fix the cause of a lint error. Do not turn the rule off.
- If you must turn a rule off, do it on one line, with a reason.

For example, a one line ignore looks like this:

```ts
// biome-ignore lint/suspicious/noExplicitAny: the old plugin API gives us no types
type PluginHook = (input: any) => void;
```

## Git

- Work on a branch. Never commit to `main`.
- Name branches by ticket, like `ili-42-label-colors`.
- Write commit messages in the present tense.
- Keep the subject under 72 characters.
- Put the ticket id at the start of the subject, then a colon.
- Rebase on `main` before you open a pull request.
- Do not force push a shared branch.
- Squash when you merge.

For example, a good commit message looks like this:

```text
ILI-42: add label colors

Labels now carry a hex color. The board shows it as a dot.
The color is checked by the Label shape in packages/schema.
```

## Pull requests

- One ticket per pull request.
- Keep it small. Split a big change.
- Fill in the template.
- Link the ticket.
- Add a screenshot for any UI change.
- Say how you tested it.
- Wait for CI to pass.
- Ask for one review.

## Releases

- We tag releases from `main`.
- Tags look like `release-` and a number.
- Write the change log by hand.
- Group changes by api, worker, web and engine.
- Do not release on a Friday.
- Run `bun run check` on the tag before you push it.

Old rule: we used to release every week. Now we release when a ticket ships.

## CI

- CI runs `bun run check`.
- CI never calls a model.
- CI never needs a secret.
- CI runs on every pull request.
- Keep CI under a few minutes.
- If CI is slow, find the slow test. Do not add a cache first.

## Docs

- Learner pages live in `docs/learner/`.
- Each lesson page has the same headings, in the same order.
- Write in plain English at grade 6.
- Keep sentences short.
- No em dashes.
- No dates in prose.
- Put commands in code fences.
- Put prompts for Claude in prompt fences.
- Write "For example" and show a real case.

## Tickets

- Tickets live in `backlog/`, one file each.
- The file name is the ticket id, like `ILI-42.md`.
- Each ticket has frontmatter with id, title, type, area and lesson.
- Do not edit a ticket to make it easier.
- Do not close a ticket in the file. The board tracks state.

## Working with Claude

- Read the ticket before you plan.
- Write a plan before you write code.
- Keep the plan in the pull request.
- Ask when the ticket is not clear.
- Run the checks yourself. Do not guess.
- Say what you did not do.

## Things that changed

This list is old. Some of it is still true.

- We moved from npm to Bun.
- We moved from Express to Hono.
- We moved from Postgres to SQLite.
- We moved from Jest to bun:test.
- We moved from ESLint and Prettier to Biome.
- We moved from webpack to Vite.
- We moved from Redux to hooks.
- We moved from Redis to the outbox table.
- We moved from napi to a CLI for the crate.

## Rules that repeat

These rules show up above too. They are here because people kept missing them.

- Use Bun, not npm.
- Run `bun run check` before you commit.
- Use double quotes.
- Keep lines under 101 characters.
- Use whole-word names.
- Use plain SQL with `?` params.
- Do not mock bun:sqlite.
- Do not use `.skip` or `.only`.
- Do not add Tailwind.
- Do not add Redux.
- Do not add ESLint or Prettier.
- Do not commit to `main`.

## Notes that disagree

These came from different people. We have not sorted them out.

- Some say keep tests next to the code. Others say keep them in `tests/`. Both are in the repo.
- Some say use `Bun.env`. Others say use `process.env`. Both work.
- Some say always use `interface` for props. The TypeScript rules above say `type`.
- Some say errors are `{ "message": "..." }`. The api rules above say `error`.
- Some say use single quotes in JSX. Biome says double quotes.
- Some say the board should wait for the api before it moves a card. The web rules say move it first.

## Security notes

- Parse every input with Zod.
- Use `?` params in SQL.
- Keep secrets in the env.
- Never commit a `.env` file.
- Keep CORS tight in production. It is open in dev.

## Last words

Keep it simple. Ship small. Run the checks.

If this file and the code disagree, the code wins. Then fix this file.
