# ILI-112 reproduce

## Cause

The PATCH route asked for `version`, but `updateIssue` never checked it.
Its `UPDATE ... WHERE id = ?` ran on any version, so a save from an old copy wrote over the newer one.

## Failing (step 3, before the fix)

```
(fail) stale changes (ILI-112) > a change with an old version gets 409  — Expected: 409, Received: 200
(fail) stale changes (ILI-112) > a stale change keeps the newer priority  — Expected: "urgent", Received: "low"
(fail) stale changes (ILI-112) > after a stale change, a change with the current version is saved  — Expected: 3, Received: 4
 19 pass
 3 fail
```

## Passing (step 6, after the fix)

```
bun test ./services/api/tests/api.test.ts
 22 pass
 0 fail
```

## Commits

```
b2428e8 fix(ILI-112): check the seen version in the issue UPDATE and send 409 when it is stale
8df8657 test(ILI-112): reproduce stale version PATCH overwriting a newer change
```

## bun run check

14 of 17 steps pass. These 3 fail, and none of them comes from this change:

- 31-plain-english: long sentences in `.claude/skills/*/SKILL.md`, which this change does not touch.
- 38-holdout-proof: ILI-112 is proven. ILI-103 and ILI-113, two dependency upgrades, fail passes-after.
- 50-e2e: the sandbox proxy blocks the Playwright browser download from cdn.playwright.dev (403).
