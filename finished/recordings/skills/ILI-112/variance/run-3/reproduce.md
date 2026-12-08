# ILI-112 reproduce

## Cause

`PATCH /api/issues/:id` required a `version` but never compared it with the stored one.
`updateIssue` ran `UPDATE ... WHERE id = ?`, so a save made from an old copy overwrote the newer change.

## Failing before the fix (step 3)

`bun test ./services/api/tests/stale-version.test.ts`

```
(fail) ILI-112 stale priority overwrite > AC-1: PATCH /api/issues/:id with an old version returns 409
       expect(stale.status).toBe(409)  Expected: 409  Received: 200
(fail) ILI-112 stale priority overwrite > AC-2: the newer change is kept
       expect(issue.body.priority).toBe("urgent")  Expected: "urgent"  Received: "low"
(fail) ILI-112 stale priority overwrite > AC-3: a save with the current version still works
       expect(current.body.version).toBe(3)  Expected: 3  Received: 4
 0 pass
 3 fail
```

## Passing after the fix (step 6)

`bun test ./services/api/tests/stale-version.test.ts`

```
 3 pass
 0 fail
 7 expect() calls
Ran 3 tests across 1 file.
```

`bun run check`: 14 of 17 steps pass. Three steps still fail, and they do not involve the files this change touched:

- `31-plain-english` flags long sentences in `.claude/skills/*/SKILL.md`.
- `38-holdout-proof` fails on the dependency tickets ILI-103 and ILI-113. Their result was `passes-after=no`.
- `50-e2e` cannot download the Playwright browser: the sandbox proxy blocked `cdn.playwright.dev` with a 403.

## Commits

```
4e48c30 fix(ILI-112): check the patch version in the UPDATE and return 409 when it is stale
088e301 test(ILI-112): reproduce stale PATCH version overwriting a newer change
```
