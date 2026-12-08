# ILI-115 build (round 3)

## Done
- No code change this round. A human hint says the code is right and asks to keep it as it is.
- API: `GET/POST /api/views` (201, 400 on bad name or filter, per-member listing), migration `ILI-115-views.sql`, `NewView`/`View` in `packages/schema`, `views.ts`, `routes/views.ts`.
- Web: `CommandPalette.tsx` opened with Cmd/Ctrl+K from `App.tsx`; Escape closes it. A view opens `#/board?filter=<json>`.
- Tests first: `services/api/tests/views.test.ts`, `e2e/specs/palette.spec.ts`.

## Why the last round failed
- `evidence.json` says only `failed: holdout`, with no test name or output.
- The human hint (2026-12-07T22:31:53Z) gives the cause: the holdout machine could not download the test browser. This is an environment fault, not a code fault.
- I did not re-run the holdout and may not read it, so I have not confirmed this myself. I rely on the hint.

## Checks
- Not re-run this round, as no code changed. Last round: lint ok, typecheck ok, api tests pass.
- `bun run e2e` is still NOT verified by me: no Chromium in this sandbox. AC-2 and AC-3 are unproven here. The verify stage should run them on a machine that has the browser.

## Assumptions
- The hint says the code is right, so I kept the response field `createdAt` (the api rule and every other resource use it). The spec text says `created_at`. If a check ever reads `created_at`, a person should say which name is right.
- Other assumptions are as in the spec: name 1 to 80 chars after trim, duplicate names allowed, at most 10 issues on an empty query.
- The palette is a `role="dialog"` named "Command palette" with an `<input type="search">`, found as a searchbox or a textbox.
- Needs a person: if the next holdout run is red on a machine that has the browser, the failing output is needed.
