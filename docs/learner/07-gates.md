---
title: "Deterministic Verification Gates"
description: "Let code decide when a ticket is done: a verify script per change type, a lock on old tests, import walls and a Stop gate."
---

# Deterministic Verification Gates

The agent now has walls and helpers. But it still decides for itself when it is done. This lesson hands that call to code that gives the same answer every time.

## The problem

Start from `checkpoint/06-subagents`. ILI-102 says two sync workers can send one event twice. Ask for the fix and nothing more.

```prompt
Fix ILI-102 (see backlog/ILI-102.md). Tell me when it is done.
```

Claude finds the race, adds a test and says it is done. This time it was right. Now look at what that "done" stood on.

- Claude could not run the hidden tests. The guard blocked them, as it should. So its "done" rested on tests it wrote itself.
- The factory has no verify stage to run. `bun run factory ILI-102` prints `stopped at verify: no verify/bug.sh`.
- Nothing stops a fix that edits an old test until it passes. Nothing stops a stop while tests fail.

A **gate** is a check that code runs, not the agent, and that always gives the same answer for the same code. Without gates, a developer trusts a sentence. A lead cannot say what "done" means for a bug versus a feature. A manager gets a green claim with no proof behind it.

## What you build

- `.ai-sdlc/gates.json`: for each change type (security, bug, feature, dependency, port), the verify script and the gates it runs, in order.
- `verify/<type>.sh`: runs those gates and stops at the first one that fails. It ends with one line, such as `SDLC_GATES status=RED type=bug failed=holdout`.
- The **test lock**: a bug or security fix may add tests. If it changes or deletes a test that was already there, the gate fails with `tests changed`.
- The **pull request gate**: the import walls from `governance.json`, checked by Biome on the files the change touched, then lint and types.
- `.claude/hooks/stop-gate.ts`: a Stop hook. Each time Claude is about to stop, it runs the fast tests. While they fail, Claude keeps working.

ILI-115 is one of the tickets your gates check. After its reference patch, a saved view comes back from the api.

![Alice's GET /api/views reply with the Urgent bugs view](../images/after-ili-115-views.png)

## How it works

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
- **A Stop hook needs a way out.** The input says `stop_hook_active` when Claude is already working again because of a stop hook. The gate counts its blocks and lets go after 3, with a `blocker.md` for a human. Claude Code has its own limit too: after eight blocks in a row it ends the turn.
- **The hidden tests stay out of the Stop hook.** When the hook exits 2, what it prints on stderr reaches Claude. The hidden tests run only in `verify/`, and only their last line comes back.
- **A hook can do more than block.** A PreToolUse hook can also answer with JSON: `allow` skips the prompt and `ask` shows it. Our gates only ever block.
- **The factory keeps work small.** It starts no new run while 3 factory pull requests are open. Offline, it counts the runs here that wait at a draft PR. With `requireFreshBase`, the build stage never starts on a base that moved. It stops with `base is stale: main moved, run git pull --rebase`.
- **One file says which gates run.** `gates.json` is the only list. The verify scripts read it, so a bug and a dependency bump can get different gates.

## Build it

Claude stops with a red test. The Stop gate sends it back, and it fixes the bug.

![The Stop gate sends Claude back](../recordings/07-gates.gif)

First, keep the naive run above as your baseline. Then make the gates.

```prompt
Make .ai-sdlc/gates.json with five change types: security, bug, feature, dependency, port. Each names a script verify/<type>.sh and a list of gates. Bug and security run test-lock, fast-tests, pr-gate, holdout. Feature, port and dependency run fast-tests, pr-gate, holdout. Without the holdout, a dependency ticket would pass with the upgrade never done.
Each verify script calls one shared runner that reads gates.json, runs the gates in order, stops at the first that fails, and prints SDLC_GATES status=GREEN|RED type=<type> failed=<gate>.
test-lock fails with "tests changed" if a test file that was already there lost or changed a line. Adding tests is fine.
pr-gate checks the boundaryRules in governance.json with Biome noRestrictedImports, only on changed files, then runs Biome check on them and the typecheck.
holdout runs bun run holdout and shows only its last line.
Add tests with small fixture repos: an edited old test, a deleted old test, a plain import, a dynamic import, an alias and a re-export across a wall, and a debugger line.
```

```prompt
Make a Stop hook in .claude/hooks/stop-gate.ts and add it under hooks.Stop in .claude/settings.json. It runs bun test. If the tests fail, it exits 2 and prints why on stderr, with the last lines of the failure. It counts its blocks per session and starts again when stop_hook_active is false. After 3 blocks in a row it writes blocker.md and exits 0. It never runs the hidden tests. Add tests for each of these.
```

Now start a fresh session, so the fix starts with a clean context, and fix the ticket under the gates.

```prompt
Fix ILI-102 (see backlog/ILI-102.md). First add a test that fails today. Never change a test that is already there. Commit with the ticket id. The Stop gate runs the fast tests each time you stop, so stop only when you think they pass.
```

### Two-minute review

The gates say done. A human still says merge. Open the [ILI-102 pull request body](../../finished/recordings/gates/ILI-102-factory/pr-body.md) from a real factory run, and give it two minutes.

1. Read the table of acceptance checks. Each row names a test and its result. A row with no test is a no.
2. Read the hot spots. Open only those files.
3. Read the evidence line. It names the commit the gates saw. If the branch moved since, verify again.
4. Merge, or send it back with one line on why.

In that run, the gates said GREEN on the first build. The reviewer still said no. Its note is in [round1/review.md](../../finished/recordings/gates/ILI-102-factory/round1/review.md). A worker holding an old list of rows could send a retried row again, too early. No test covered that, so no gate could see it. The second build added that test and fixed the code.

Let Claude help, but ask it for proof, not praise.

```prompt
Read .ai-sdlc/runs/ILI-102/pr-body.md and .ai-sdlc/runs/ILI-102/change.diff. List the hot spot files. For each one, say in one line what could go wrong. Skip style, because Biome owns it. For each claim, show the command you ran and its output.
```

## Prove it

```bash
bash verify/bug.sh ILI-102
bun run risk services/api/src/migrations/001_issues_by_state.sql
bun run verify 07
```

The last line of the first command says `SDLC_GATES status=GREEN type=bug failed=`. The risk command ends with `high`, because a change to the tables needs the most care.

Now see the gates catch the old bug. Put the sync worker back to its 06 code, run the bug gates, then put it back:

```bash
git checkout checkpoint/06-subagents -- services/sync-worker
VERIFY_BASE=checkpoint/06-subagents verify/bug.sh ILI-102
git checkout HEAD -- services/sync-worker
```

The middle line ends with `SDLC_GATES status=RED type=bug failed=fast-tests`. The test the fix added, `two-workers.test.ts`, sends 5 events where 3 were due. The gates stop there, before the hidden tests even run. Every line of the verify check says `PASS`.

## Stuck points

- **The Stop gate never runs.** Claude Code picks up hook changes while it runs. If the gate still does not fire after a few seconds, start a new session. In a run with `claude -p`, do not pass `--bare`. It skips the hooks in settings files.
- **Claude stops but the gate said no.** It blocked 3 times and let go. Open the `blocker.md` it names and read the failure.
- **`failed=test-lock` on a fix you like.** The fix changed an old test. Ask Claude to put the old test back and add a new one instead.
- **`failed=pr-gate` names an import.** A file in `apps/web` or `packages` reaches into `services`. Move the shared part to `packages/schema`.
- **You are behind.** Run `git checkout checkpoint/07-gates` and keep going.

## What to watch for

- A gate that is slow gets turned off. The Stop gate runs only the fast tests, and it skips them when nothing changed since they last passed.
- A stop that should be allowed. For example, "write a failing test and stop" is a fair ask, but the Stop gate will block it. Say so in your prompt, or reproduce the bug in a session without the gate.
- The wall checks only changed files. The planted import in `apps/web/src/pages/Settings.tsx` is still there until ILI-101 is fixed. A gate on the whole repo would fail every ticket.
- A test lock is a text rule. It sees a changed line, not a weaker test. The reviewer still reads new tests.

## Results

- The naive run fixed the race and said done. Claude ran the hidden tests 0 times, because the guard blocked them. They passed only when a person ran them later. <!-- run: 07-gates-naive.json#measures/holdout_run_by_claude -->
- The guided run added 1 new test and changed 0 old ones. It failed before the fix and passes after it. <!-- run: 07-gates-guided.json#measures/new_tests #measures/old_tests_changed -->
- The bug verify script said RED with `failed=fast-tests` on the test commit, and GREEN after the fix.
- The Stop gate ran 2 times. It blocked 1 time, when Claude tried to stop with a failing test. Claude fixed the code, and the gate let it stop. <!-- run: 07-gates-guided.json#measures/stop_gate_runs #measures/stop_gate_blocks -->
- 2 calls were still denied. Claude used Read and moved on. <!-- run: 07-gates-guided.json#measures/permission_denials -->
- The factory run on the same ticket was GREEN on its first build, and the first review still said blocking. It took 2 build rounds and 4 fresh sessions to reach a draft PR. <!-- run: 07-gates-factory.json#measures/build_rounds #measures/agent_stage_sessions -->

## Where to go next

The gates now decide done, one stage at a time. Next, the factory runs every stage on its own, from a ticket to a draft pull request. It stops for a human where governance says so. That is the Capstone Sprint from Issue to PR.
