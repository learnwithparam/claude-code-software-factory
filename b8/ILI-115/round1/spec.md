# ILI-115: Saved views and a Cmd+K command palette

## Acceptance

- AC-1: POST /api/views saves a named filter for the member and replies 201. GET /api/views lists only that member's views. Test: services/api/tests/api.test.ts
- AC-2: Cmd+K opens a palette that lists views and issues. Test: e2e/specs/palette.spec.ts
- AC-3: The page has no console errors at 1440 and 375 wide. Test: e2e/specs/palette.spec.ts

## Non-goals

- No delete, rename or edit of views.
- No new search endpoint, and no server-side search.
- No sharing of views between members.
- No change to `services/api/src/filter.ts` or `packages/filter`.
- No fix for any other backlog fault.

## Assumptions

- Risk is high: the new migration `services/api/src/migrations/002_saved_views.sql` is on a high risk path. It needs 2 approvals, and a person must approve a path under protectedPaths first.
- Stored filter: the `FilterSchema` type from `packages/schema`, checked with zod on POST. The view code does not use the `services/api/src/filter.ts` copy.
- Body is `{ name, filter }`. A blank or missing name, or an invalid filter, replies 400 with the same `{ error }` shape as the other routes.
- Duplicate names are allowed per member (no 409). The ticket is silent on this.
- Views are private. GET filters by the member id from `requireMember`, and guests can save views too.
- GET returns a bare array, newest first, with no paging.
- The palette lists the member's views and the issues the board has already loaded, filtered on the client by title and capped at 50 items.
- Cmd+K (macOS) or Ctrl+K (elsewhere) toggles the palette, and Escape closes it. Choosing a view applies its filter to the board. Choosing an issue opens its page.
- "Console errors" means `console.error` and uncaught page errors only, not warnings. It is checked at 1440 and 375 px, with a 16px side gutter at 375.
- `holdout/ILI-115/` is not read. Only `bun run holdout ILI-115` runs it.
- Open question: should the work be split into an API ticket and a palette ticket? Suggested answer: no, it is small enough for one pull request.

## Plan

1. Write the failing tests first: API tests for AC-1 in `services/api/tests/api.test.ts` (201, 400, a second member sees none) and `e2e/specs/palette.spec.ts` for AC-2 and AC-3.
2. Add `ViewSchema` and its type to `packages/schema/src/index.ts`.
3. Add the migration `services/api/src/migrations/002_saved_views.sql`, which creates the views table with a member id and a created-at time.
4. Add `services/api/src/routes/views.ts` with POST and GET, and register it in `services/api/src/app.ts` and `services/api/src/routes.ts`.
5. Add `apps/web/src/components/CommandPalette.tsx`, view calls in `apps/web/src/api.ts`, and the shortcut and board wiring in `apps/web/src/App.tsx` and `apps/web/src/pages/Board.tsx`.
6. Run `bun run check lint`, `bun run check typecheck`, `bun test ./services/api/tests/api.test.ts`, `bun run e2e` and `bun run holdout ILI-115`.
