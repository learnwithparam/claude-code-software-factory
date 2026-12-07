# ILI-112 reproduce

## Cause

`PATCH /api/issues/:id` required a `version` but never compared it with the stored one.
`updateIssue` ran `UPDATE issues ... WHERE id = ?`, so a save based on an old copy overwrote the newer change.

## Failing (step 3, before the fix)

```
bun test ./services/api/tests/stale-version.test.ts
(fail) stale version > a change with an old version gets 409       Expected: 409     Received: 200
(fail) stale version > the newer change is kept after a stale save  Expected: "urgent" Received: "low"
(fail) stale version > a save with the current version works after a stale one is turned away  Expected: 3  Received: 4
 0 pass
 3 fail
```

## Passing (step 6, after the fix)

```
bun test ./services/api/tests/stale-version.test.ts
 3 pass
 0 fail
```

## Commits

```
b791882 fix(ILI-112): PATCH ignored the version it was sent, so a stale save overwrote newer changes
a97fda7 test(ILI-112): reproduce stale version PATCH overwriting a newer change
```

## bun run check

14 of 17 steps pass. These 3 fail, and none comes from this change:

- 31-plain-english: long sentences in `.claude/skills/*/SKILL.md`, which this change does not touch.
- 38-holdout-proof: ILI-112 is proven (fails-before=yes passes-after=yes). ILI-103 and ILI-113 are not. They are dependency upgrades that do not touch the PATCH version path.
- 50-e2e: the proxy blocks the Playwright browser download from `cdn.playwright.dev`.
