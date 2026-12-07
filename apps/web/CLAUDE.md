# The web board

Vite and React. Run `bun run api` and `bun run web` side by side.
The Vite server runs on port 8821 and sends every /api call to port 8820. See `vite.config.ts`.

## Map

- `src/App.tsx` is the frame: the side bar and the page the address picks.
- `src/routes.ts` lists the pages. The part after # in the address picks the page.
- `src/pages/` has one file per page. `src/parts/` has small shared parts.
- `src/api.ts` makes every call to the api.
- `src/hooks.ts` has `useRoute` and `useLoad`.
- `src/schema.ts` brings in the shared types from `packages/schema`, as types only.
- `src/session.ts` keeps the demo token in local storage.
- `src/styles.css` holds all the styles.

## Rules

- A new page goes in `src/routes.ts` and in `src/App.tsx`.
- Call the api only through `src/api.ts`. Never call `fetch` in a part.
- Take types from `src/schema.ts`. Never import from the services folder. Governance blocks it.
- Load data with `useLoad`. Show a loading state and a failed state with role alert.
- Use function parts and hooks. Name part files in PascalCase, like `src/pages/Board.tsx`.
- Give each list item a stable key, such as the issue id. Never use the index.
- Use plain CSS in `src/styles.css`, with the CSS variables at the top. Do not add Tailwind.
- Do not add a data library or a state library. Hooks are enough here.

## Access

- Every button, input and link has a name a screen reader can say.
- A badge that repeats nearby text gets aria-hidden.
- Keyboard users can reach every control. Keep the skip link in `src/App.tsx`.
- The browser tests run at 1440 and 375 wide. Check both.
