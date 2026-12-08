# ILI-112 reproduce

## Cause

`PATCH /api/issues/:id` required a `version`, but `updateIssue` in `services/api/src/issues.ts`
never compared it. The UPDATE matched on `id` alone, so a save based on an old copy overwrote the newer one.

## Failing (step 3, before the fix)

```
bun test ./tests/api.test.ts   (from services/api)
(fail) stale changes > AC-1: a change with an old version gets 409   Expected: 409  Received: 200
(fail) stale changes > AC-2: the newer change is kept                 Expected: "urgent"  Received: "low"
(fail) stale changes > AC-3: a change with the current version still works after a stale one   Expected: 3  Received: 4
 19 pass
 3 fail
```

## Passing (step 6, after the fix)

```
bun test ./tests/api.test.ts   (from services/api)
 22 pass
 0 fail
```

## Commits

```
402f999 fix(ILI-112): only save a PATCH when its version matches the stored one, else 409
7ae46f4 test(ILI-112): reproduce stale PATCH overwriting a newer change
```

## bun run check

Lint, typecheck, cargo, parity and e2e pass. Three steps fail, and none of them comes from this change:

- 20-tests: two factory tests timed out at 5 s during the full run. Run alone, they pass (16 pass, 0 fail).
- 31-plain-english: long sentences in four `.claude/skills/*/SKILL.md` files, which this ticket does not touch.
- 38-holdout-proof: ILI-103 and ILI-113 have passes-after=no. Their reference patches touch `bun.lock`,
  `package.json`, `slug.ts` and `routes.ts`, not the files this fix changed. ILI-112 itself is proven.
