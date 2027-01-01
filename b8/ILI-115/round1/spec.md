# ILI-115: Saved views and a Cmd+K command palette

## Acceptance

- AC-1: POST /api/views saves a named filter for the member and replies 201. GET /api/views lists only that member's views. Test: services/api/tests/views.test.ts
- AC-2: Cmd+K opens a palette that lists views and issues. Test: e2e/specs/palette.spec.ts
- AC-3: The page has no console errors at 1440 and 375 wide. Test: e2e/specs/palette.spec.ts

## Non-goals

- No screen or button for saving a view. Views are saved through POST /api/views only.
- No editing, deleting, renaming or sharing of views.
- No filter builder on the board.
- No on-screen button for the palette, so a touch-only user cannot open it.
- No fuzzy ranking or actions in the palette.
- No fix to GET /api/search. That is ILI-121.

## Assumptions

- **Saving from the page:** is `POST /api/views` enough, although the ticket says "let them save a filter"? Assumed: yes, because no acceptance line asks for a save screen and the board has no filter builder. Check this one first.
- **Body:** `{ name, filter }`. `filter` is the JSON string that `GET /api/issues?filter=` accepts, stored as sent.
- **Bad input:** an empty name, a name over 200 characters or an invalid filter gets 400.
- **Duplicate name:** a name the same member already uses gets 409. Two members may use the same name.
- **Reply:** POST returns the view `{ id, name, filter }`. GET returns a bare array of the caller's own views.
- **Palette issues (differs from triage):** use `GET /api/issues`, not the search route. Search returns other workspaces' issues (ILI-121), so the palette must not use it.
- **Palette search:** typing narrows views by name and issues by key or title, ignoring case, in the browser.
- **Opening a view:** it goes to `#/board?view=<id>`. The board shows the view's name and only the issues that match its filter.
- **Unknown view id:** the board says the view was not found, with role alert.
- **Keys:** Cmd+K or Ctrl+K opens the palette on any signed-in page. Escape closes it, arrows move and Enter opens.
- **Stop gate still fails, needs a person:** `factory/tests/stale.test.ts` cannot apply `finished/reference/ILI-115.patch` (417 pass, 1 fail, seen three times). This stage only plans: it changed no files and has not fixed it, so the run must not be treated as green. The cause is not confirmed. The errors say some patch files already exist, so check what `checkpoint/00-start` holds in this clone.

## Plan

1. Write `services/api/tests/views.test.ts` first: 201, own views only, 400, 409 and 401. Then add the `View` shape to `packages/schema/src/index.ts`.
2. Add `services/api/src/migrations/002_views.sql` (high risk path). Use `CREATE TABLE IF NOT EXISTS` with a unique key on member and name.
3. Add `services/api/src/routes/views.ts`, scoped to the signed-in member. Mount it in `app.ts` and add its shapes to `routes.ts`.
4. Write `e2e/specs/palette.spec.ts`. Seed a view through the api, open the palette, jump to the view and to an issue, at both widths with the fixture's error guard on.
5. Add the view calls to `apps/web/src/api.ts` and the type to `schema.ts`. Add `parts/CommandPalette.tsx`, mount it in `App.tsx` and style it in `styles.css`.
6. Make `Board.tsx` apply `?view=<id>` by passing the view's filter to `GET /api/issues`. It must reload when only the view id changes. Then run lint, typecheck, `bun test` for the api and `bun run e2e`.
