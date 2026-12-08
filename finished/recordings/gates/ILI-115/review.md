# Review of ILI-115

## Findings

None that block.

- **AC-1** is covered by `services/api/tests/views.test.ts`. The test "saving a view replies 201 with the new view" would fail without the change. "a member lists only their own views" checks alice, bob and carol. `listViews` filters on both `workspace_id` and `member_id`, and `POST` takes the owner from the signed-in member, not from the body.
- **AC-2** is covered by `e2e/specs/palette.spec.ts`. It saves a view over the API, presses Cmd/Ctrl+K, and expects the view name and `ACME-1` in a dialog named "Command palette".
- **AC-3** is covered by the same spec file. `e2e/fixtures.ts` fails any test on a console error, and `e2e/browser-config.ts` runs each test at 1440 and 375 wide. I did not run it.
- **Input checks:** `POST /api/views` goes through `jsonBody(NewView)`, so name and filter are checked before they are stored. The tests cover an empty name (400), a bad filter (400) and a missing token (401). The new route is mounted in `app.ts` under the same member context as the other routes, so it has the same role check as `/api/issues`. The SQL uses bound parameters, and no secret is added.
- **Palette links** work. `matchRoute` drops everything after `?`, so `#/board?filter=<json>` still opens the board. `GET /api/issues` already accepts a JSON `filter` query.
- **No test was weakened or deleted** in the ILI-115 files. The `settings.spec.ts` change is part of an earlier ticket's secret fix, not this one.

## Notes

1. `e2e/specs/palette.spec.ts` was not run in this review or in the last build round, because there was no browser. AC-2 and AC-3 rest on the hint that the holdout failed only because the machine could not download the browser. The verify stage needs to run `bun run e2e` where a browser exists.
2. `evidence.json` lists far more than ILI-115. `base` is 486e38d, and the diff includes `.ai-sdlc/governance.json`, `.claude/**`, `factory/**`, `scripts/**`, the ILI-101 settings and secret fix, and the 409 version check in `updateIssue`. I cannot tell from the diff which of these came in with earlier checkpoints. The ILI-115 commits are only 9c17890, cce6586 and 7534878. A person should confirm the base ref is right, because the protected paths among those files need a human.
3. `CommandPalette` has no focus trap, so Tab can leave the dialog while `aria-modal` is set. This is minor.
4. The palette fetches all issues on every open and does not cache them. This is fine at the current size.

## Assumptions

- The reply field is `createdAt`, not the spec's `created_at`. The api and every other resource use `createdAt`. A person should say which name is right if a check ever reads `created_at`.
- I did not read the hidden test, as the rules forbid it. I rely on the human hint that the holdout failure came from the missing test browser, and I could not confirm that.
- A view name is 1 to 80 characters after trimming. Duplicate names are allowed. An empty query shows at most 10 issues.

VERDICT: clean
