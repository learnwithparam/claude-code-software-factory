---
title: "Deterministic Verification Gates"
description: "Let code decide when a ticket is done: a verify script per change type, a lock on old tests, import walls and a Stop gate."
---

# Deterministic Verification Gates

The agent now has walls and helpers. But it still decides for itself when it is done. This lesson hands that call to code that gives the same answer every time.

## 1. Hook & Goal

**The problem:** Start from `checkpoint/06-subagents`. ILI-102 says two sync workers can send one event twice. Ask for the fix and nothing more.

```prompt
Fix ILI-102 (see backlog/ILI-102.md). Tell me when it is done.
```

Claude finds the race, adds a test and says it is done. This time it was right. Now look at what that "done" stood on.

- Claude could not run the hidden tests. The guard blocked them, as it should. So its "done" rested on tests it wrote itself.
- The factory has no verify stage to run. `bun run factory ILI-102` prints `stopped at verify: no verify/bug.sh`.
- Nothing stops a fix that edits an old test until it passes. Nothing stops a stop while tests fail.

A **gate** is a check that code runs, not the agent, and that always gives the same answer for the same code. Without gates, a developer trusts a sentence. A lead cannot say what "done" means for a bug versus a feature. A manager gets a green claim with no proof behind it.

**Your goal:**

- `.ai-sdlc/gates.json`: for each change type (security, bug, feature, dependency, port), the verify script and the gates it runs, in order.
- `verify/<type>.sh`: runs those gates and stops at the first one that fails. It ends with one line, such as `SDLC_GATES status=RED type=bug failed=holdout`.
- The **test lock**: a bug or security fix may add tests. If it changes or deletes a test that was already there, the gate fails with `tests changed`.
- The **pull request gate**: the import walls from `governance.json`, checked by Biome on the files the change touched, then lint and types.
- `.claude/hooks/stop-gate.ts`: a Stop hook. Each time Claude is about to stop, it runs the fast tests. While they fail, Claude keeps working.

## 2. Picture & Mental Model

```mermaid
flowchart LR
  C[Claude says done] --> S{Stop gate: fast tests pass?}
  S -- no, block 1 to 3 --> C
  S -- no, block 4 --> H[blocker.md: a human looks]
  S -- yes --> V[verify/bug.sh]
  V --> L{test lock}
  L -- old test changed --> R[RED failed=test-lock]
  L -- ok --> F{fast tests} --> P{pr-gate: walls, lint, types} --> O{hidden tests}
  O -- fail --> R2[RED failed=holdout]
  O -- pass --> G[GREEN]
```

Each part follows the official Claude Code hooks guide.

- **A Stop hook runs when Claude is about to finish.** If it exits with code 2, Claude does not stop. The text it prints on stderr goes back to Claude as the reason.
- **A Stop hook needs a way out.** The input says `stop_hook_active` when Claude is already working again because of a stop hook. The gate counts its blocks and lets go after 3, with a `blocker.md` for a human. Claude Code has its own limit too.
- **The hidden tests stay out of the Stop hook.** Whatever the hook prints reaches Claude. The hidden tests run only in `verify/`, and only their last line comes back.
- **One file says which gates run.** `gates.json` is the only list. The verify scripts read it, so a bug and a dependency bump can get different gates.

**Pieces:**

| Piece | What it does |
| --- | --- |
| `.ai-sdlc/gates.json` | for each change type (security, bug, feature, dependency, port), the verify script and the gates it runs, in order. |
| `verify/<type>.sh` | runs those gates and stops at the first one that fails. It ends with one line, such as `SDLC_GATES status=RED type=bug failed=holdout`. |
| The test lock | The test lock: a bug or security fix may add tests. If it changes or deletes a test that was already there, the gate fails with `tests changed`. |
| The pull request gate | The pull request gate: the import walls from `governance.json`, checked by Biome on the files the change touched, then lint and types. |
| `.claude/hooks/stop-gate.ts` | a Stop hook. Each time Claude is about to stop, it runs the fast tests. While they fail, Claude keeps working. |

## 3. Hands-On Steps

### Step 1: Build it

First, keep the naive run above as your baseline. Then make the gates.

```prompt
Make .ai-sdlc/gates.json with five change types: security, bug, feature, dependency, port. Each names a script verify/<type>.sh and a list of gates. Bug and security run test-lock, fast-tests, pr-gate, holdout. Feature and port run fast-tests, pr-gate, holdout. Dependency runs fast-tests and pr-gate.
Each verify script calls one shared runner that reads gates.json, runs the gates in order, stops at the first that fails, and prints SDLC_GATES status=GREEN|RED type=<type> failed=<gate>.
test-lock fails with "tests changed" if a test file that was already there lost or changed a line. Adding tests is fine.
pr-gate checks the boundaryRules in governance.json with Biome noRestrictedImports, only on changed files, then runs Biome check on them and the typecheck.
holdout runs bun run holdout and shows only its last line.
Add tests with small fixture repos: an edited old test, a deleted old test, a plain import, a dynamic import, an alias and a re-export across a wall, and a debugger line.
```

```prompt
Make a Stop hook in .claude/hooks/stop-gate.ts and add it under hooks.Stop in .claude/settings.json. It runs bun test. If the tests fail, it exits 2 and prints why on stderr, with the last lines of the failure. It counts its blocks per session and starts again when stop_hook_active is false. After 3 blocks in a row it writes blocker.md and exits 0. It never runs the hidden tests. Add tests for each of these.
```

Now start a fresh session, so the new hook loads, and fix the ticket under the gates.

```prompt
Fix ILI-102 (see backlog/ILI-102.md). First add a test that fails today. Never change a test that is already there. Commit with the ticket id. The Stop gate runs the fast tests each time you stop, so stop only when you think they pass.
```

**Expect:** Claude finishes and the files named above exist.

**Fix if stuck:** You may see this: The Stop gate never runs. Hooks load when a session starts. Start a new one. In a run with `claude -p`, project settings must load, so do not pass `--bare`.

### Step 2: Prove it

```bash
bash verify/bug.sh ILI-102
bun run verify 07
```

The last line of the first command says `SDLC_GATES status=GREEN type=bug failed=`. On `checkpoint/06-subagents` the same ticket gives `status=RED` with `failed=holdout`. Every line of the verify check says `PASS`.

**Expect:** Every line of the verify check says `PASS`.

**Fix if stuck:** You may see this: `failed=test-lock` on a fix you like. The fix changed an old test. Ask Claude to put the old test back and add a new one instead.

## 4. Code Pointer

The code for this lesson is in `factory/`.

**Stuck points:**

- **The Stop gate never runs.** Hooks load when a session starts. Start a new one. In a run with `claude -p`, project settings must load, so do not pass `--bare`.
- **Claude stops but the gate said no.** It blocked 3 times and let go. Open the `blocker.md` it names and read the failure.
- **`failed=test-lock` on a fix you like.** The fix changed an old test. Ask Claude to put the old test back and add a new one instead.
- **`failed=pr-gate` names an import.** A file in `apps/web` or `packages` reaches into `services`. Move the shared part to `packages/schema`.
- **You are behind.** Run `git checkout checkpoint/07-gates` and keep going.

**Watch for:**

- A gate that is slow gets turned off. The Stop gate runs only the fast tests, and it skips them when nothing changed since they last passed.
- A stop that should be allowed. For example, "write a failing test and stop" is a fair ask, but the Stop gate will block it. Say so in your prompt, or reproduce the bug in a session without the gate.
- The wall checks only changed files. The planted import in `apps/web/src/pages/Settings.tsx` is still there until ILI-101 is fixed. A gate on the whole repo would fail every ticket.
- A test lock is a text rule. It sees a changed line, not a weaker test. The reviewer still reads new tests.

## 5. Self-Check

**Question:** Why does the Stop gate not run after building the gates?

**Answer:** Hooks load when a session starts. The Stop gate only runs in a new session. Start a fresh one after building the gates.

**Results:**

- The naive run fixed the race and said done. Claude ran the hidden tests 0 times, because the guard blocked them. They passed only when a person ran them later.
- The guided run added 2 new tests and changed 0 old ones. 1 of them failed before the fix and passes after it.
- The bug verify script said RED with `failed=holdout` on the old code, and GREEN after the fix.
- The Stop gate ran 1 time and the tests passed, so it never had to block. Its tests prove the block, not this run.
- 7 calls were still denied, such as `cat` chains and `bun run holdout`. Claude used Read and moved on.

**Next:**

The gates now decide done, one stage at a time. Next, the factory runs every stage on its own, from a ticket to a draft pull request. It stops for a human where governance says so. That is the Capstone Sprint from Issue to PR.
