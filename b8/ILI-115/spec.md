# ILI-115: Saved views and a Cmd+K command palette

## Acceptance

- AC-1: POST /api/views saves a named filter for the member and replies 201. GET /api/views lists only that member's views. Test: services/api/tests/views.test.ts
- AC-2: Cmd+K opens a palette that lists views and issues. Test: e2e/specs/palette.spec.ts
- AC-3: The page has no console errors at 1440 and 375 wide. Test: e2e/specs/palette.spec.ts

## Non-goals

- No edit, rename or delete of views.
- No sharing of views between members.
- No new search endpoint, and no fuzzy search.
- No view limit or unique-name rule.
- No change to `holdout/`, which is not read.

## Assumptions

Each item is a question the ticket leaves open, with the suggested answer used for the build.

- Does a view store the filter as sent? Yes. It stores the filter exactly as `FilterSchema` in `packages/schema` accepts it, validated with zod through `jsonBody`.
- Where is it stored? In a new migration, `services/api/src/migrations/ILI-115-views.sql`. Columns are workspace_id, member_id, name, filter (JSON text) and created_at. `db.ts` is high risk, so a person must review that file.
- What happens on a duplicate name? It is allowed, with no unique constraint. A person should confirm this.
- Are there limits? No view count limit. A name must be 1 to 80 characters after trim. The 80 is a guess.
- What is the reply to bad input? An invalid filter or an empty name gets 400 with `{ "error": "..." }`, as the api rule says.
- Can members see each other's views? No. GET filters by workspace id and member id from `context.get("member")`. Views are private.
- What does POST reply with? 201 and the new view (id, name, filter, created_at).
- How does the palette search? It uses the existing GET /api/views and GET /api/issues. It filters on the client by a case-insensitive substring match on view name, issue title and issue key.
- How many issues show when the query is empty? At most 10. This is a guess.
- How does it open and close? Cmd+K (Ctrl+K elsewhere) opens it and Escape closes it. There is no button.
- What does choosing an item do? A view applies its filter on the board. An issue opens its issue page.
- How is AC-3 checked? The browser test listens for console errors at 1440 and 375 wide, with the palette both closed and open.

## Plan

1. Write `services/api/tests/views.test.ts` first. It covers 201, 400, and GET listing only the caller's views.
2. Add the migration, the `FilterSchema` view types in `packages/schema/src/index.ts`, and `services/api/src/views.ts` for the queries.
3. Add `services/api/src/routes/views.ts` and wire it into `routes.ts` and `app.ts`.
4. Write `e2e/specs/palette.spec.ts` first. It covers opening the palette and the console check at 1440 and 375.
5. Add the views calls in `apps/web/src/api.ts` and `apps/web/src/parts/CommandPalette.tsx`, with the key handler in `App.tsx`.
6. Run `bun run check lint`, `bun run check typecheck`, `bun test ./services/api/tests/views.test.ts` and `bun run e2e`.
