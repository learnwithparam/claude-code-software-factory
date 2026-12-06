# ILI-112 reproduce

## Cause

`PATCH /api/issues/:id` needed a `version` in the body but never checked it.
`updateIssue` in `services/api/src/issues.ts` ran `UPDATE ... WHERE id = ?`.
So a save made from an old copy wrote over the newer change and nobody was told.

## Failing (step 3, before the fix)

```
(fail) two people change one issue (ILI-112) > AC-1: a change with an old version gets 409
  expect(stale.status).toBe(409)  Expected: 409  Received: 200
(fail) two people change one issue (ILI-112) > AC-2: the newer change is kept after a stale save
  expect(issue.body.priority).toBe("urgent")  Expected: "urgent"  Received: "low"
(fail) two people change one issue (ILI-112) > AC-3: after a 409, a save with the current version still works
  expect(stale.status).toBe(409)  Expected: 409  Received: 200
 19 pass
 3 fail
```

## Passing (step 6, after the fix)

```
bun test ./services/api/tests/api.test.ts
 22 pass
 0 fail
```

`bun run check`: 15 of 17 steps pass. The 2 that fail are not caused by this change:

- `31-plain-english`: the sentences it flags are only in `.claude/skills/*/SKILL.md`. This change does not touch those files.
- `38-holdout-proof`: ILI-112 shows `fails-before=yes passes-after=yes`. The steps fail on ILI-103 and ILI-113 instead. Their patches change `bun.lock`, `services/api/package.json`, `slug.ts` and `routes.ts`. None of those files are changed here.

## Commits

```
0bccfbb fix(ILI-112): PATCH ignored the sent version, so a stale save overwrote newer changes
dba0e66 test(ILI-112): reproduce stale PATCH overwriting a newer priority change
```
