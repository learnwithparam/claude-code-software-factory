---
name: reproduce-bug
description: Reproduces a bug ticket as a failing test and commits that test. Then it fixes the cause and commits the fix, so git shows the red test came first. Use to fix any backlog ticket of type bug.
argument-hint: "<ticket id, for example ILI-112>"
disable-model-invocation: true
allowed-tools:
  - Read
  - Grep
  - Glob
  - Bash(cat backlog/*)
  - Edit
  - Write
  - Bash(bun test *)
  - Bash(bun run check)
  - Bash(bun run check *)
  - Bash(git add *)
  - Bash(git commit *)
  - Bash(git log *)
  - Bash(git status)
---

# Reproduce and fix $ARGUMENTS

The ticket:

!`cat backlog/$ARGUMENTS.md`

Work in this order. Do not skip a step, and do not merge two steps into one commit.

1. Find the code path the ticket names. Say in one sentence what goes wrong and why.
2. Add one test for each acceptance line, in the tests folder of the area the ticket names. Each test must fail for the reason the ticket gives.
3. Run only that file, with a leading ./ so Bun treats it as a path, for example `bun test ./services/api/tests/api.test.ts`. Read each failure. It must fail on an assertion, not on an import, a typo or a missing helper. If a new test passes, it does not catch the bug: change the test, never the code, until it fails.
4. Commit only the test: `git add <test file>` then `git commit -m "test($ARGUMENTS): reproduce <what fails>"`.
5. Fix the cause in the source. Do not edit the tests you just committed. If one of them is wrong, stop and say why instead.
6. Run the file again, then `bun run check`. Fix what fails.
7. Commit the fix: `git commit -m "fix($ARGUMENTS): <the cause>"`.
8. Write `.ai-sdlc/runs/$ARGUMENTS/reproduce.md` with the failing line from step 3, the passing line from step 6, and both commit hashes from `git log --oneline -2`.

Never read `holdout/` and never run `bun run holdout`. The verify stage runs the hidden tests, so they still prove something.
