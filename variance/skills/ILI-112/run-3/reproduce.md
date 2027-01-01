# ILI-112 reproduce

## Cause

`updateIssue` in `services/api/src/issues.ts` ran `UPDATE issues ... WHERE id = ?` and never compared the `version` the client sent, so a save based on an old copy overwrote a newer change.

## Failing (step 3, `bun test ./services/api/tests/api.test.ts`, before the fix)

```
(fail) stale saves (ILI-112) > AC-1: a change with an old version gets 409   — Expected: 409, Received: 200
(fail) stale saves (ILI-112) > AC-2: the newer change is kept after a stale save   — Expected: "urgent", Received: "low"
(fail) stale saves (ILI-112) > AC-3: a save with the current version still works after a stale one   — Expected: 3, Received: 4
19 pass, 3 fail
```

## Passing (step 6, same file, after the fix)

```
22 pass
0 fail
```

## Commits (`git log --oneline -2`)

```
80b34ee fix(ILI-112): only save a PATCH when its version is still the stored one
1c19a4b test(ILI-112): reproduce stale PATCH overwriting a newer priority
```

## `bun run check`

14 of 17 steps pass. Three fail for reasons outside this ticket:

- `50-e2e`: the Playwright browser download from cdn.playwright.dev is blocked by this sandbox's network (HTTP 403).
- `31-plain-english`: long sentences in the `description` of four `.claude/skills/*/SKILL.md` files. This change does not touch them.
- `38-holdout-proof`: ILI-103 and ILI-113 reference patches do not pass. Both are dependency-bump tickets, and the proof builds from the start tag or HEAD, not this working tree. ILI-112 reports `fails-before=yes passes-after=yes`.
