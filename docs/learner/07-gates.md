---
title: "Deterministic Verification Gates"
description: "Let code decide when a ticket is done. A verify script per change type, a lock on old tests, import walls and a Stop gate decide it."
---

# Deterministic Verification Gates

## 1. Hook & Goal

**Where you are:** Builders now run at once, and a reviewer reads each change. But Claude still decides on its own when a ticket is done.

**The problem:** Claude decides for itself when a ticket is done. Its "done" rests on tests it wrote itself.

**Your goal:** Code decides done. A verify script per change type, a lock on old tests, import walls and a Stop gate all give the same answer every time.

Start from `checkpoint/06-subagents`. ILI-102 says two sync workers can send one event twice. Ask for the fix and nothing more.

```prompt
Fix ILI-102 (see backlog/ILI-102.md). Tell me when it is done.
```

Claude finds the race, adds a test and says it is done. This time it was right. Now look at what that "done" stood on.

- Claude could not run the hidden tests. The guard blocked them, as it should.
- The factory has no verify stage to run. `bun run factory ILI-102` prints `stopped at verify: no verify/bug.sh`.
- Nothing stops a fix that edits an old test until it passes. Nothing stops a stop while tests fail.

A **gate** is a check that code runs, not the agent. It always gives the same answer for the same code. Without gates, a developer trusts a sentence. A lead cannot say what "done" means for a bug or a feature. A manager gets a green claim with no proof behind it.

### What we measured

- The naive run fixed the race and said done. Claude ran the hidden tests 0 times, because the guard blocked them. They passed only when a person ran them later. <!-- run: 07-gates-naive.json#measures/holdout_run_by_claude -->
- The guided run added 1 new test and changed 0 old ones. It failed before the fix and passes after it. <!-- run: 07-gates-guided.json#measures/new_tests #measures/old_tests_changed -->
- The bug verify script said RED with `failed=fast-tests` on the test commit, and GREEN after the fix.
- The Stop gate ran 2 times. It blocked 1 time, when Claude tried to stop with a failing test. Claude fixed the code, and the gate let it stop. <!-- run: 07-gates-guided.json#measures/stop_gate_runs #measures/stop_gate_blocks -->
- 2 calls were still denied. Claude used Read and moved on. <!-- run: 07-gates-guided.json#measures/permission_denials -->
- The factory run on the same ticket was GREEN on its first build, and the first review still said blocking. It took 2 build rounds and 4 fresh sessions to reach a draft PR. <!-- run: 07-gates-factory.json#measures/build_rounds #measures/agent_stage_sessions -->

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

> **Shows:** the Stop gate first, then each gate of the bug script in order.

| Piece | What it does | Why you check it |
| --- | --- | --- |
| `.ai-sdlc/gates.json` | Lists the verify script and gates for each change type | It is the only list, so a bug and a bump can get different gates |
| `verify/<type>.sh` | Runs the gates and stops at the first one that fails | Its last line, such as `SDLC_GATES status=RED type=bug failed=holdout`, is the answer |
| Test lock | Fails with `tests changed` when a fix edits an old test | A bug fix may add tests, never weaken them |
| Pull request gate | Checks the import walls, lint and types on changed files | It catches a web file that reaches into `services` |
| `.claude/hooks/stop-gate.ts` | Runs the fast tests each time Claude is about to stop | Claude keeps working while they fail |

Each part follows the official Claude Code hooks guide.

- **A Stop hook runs when Claude is about to finish.** If it exits with code 2, Claude does not stop. The text it prints on stderr goes back to Claude as the reason.
- **A Stop hook needs a way out.** The gate counts its blocks and lets go after 3, with a `blocker.md` for a human. Claude Code has its own limit too: after eight blocks in a row it ends the turn.
- **The hidden tests stay out of the Stop hook.** When the hook exits 2, what it prints on stderr reaches Claude. The hidden tests run only in `verify/`, and only their last line comes back.
- **A hook can do more than block.** A PreToolUse hook can also answer with JSON: `allow` skips the prompt and `ask` shows it. Our gates only ever block.
- **The factory keeps work small.** It starts no new run while 3 factory pull requests are open. With `requireFreshBase`, the build never starts on a base that moved.

ILI-115 is one of the tickets your gates check. After its reference patch, a saved view comes back from the api.

![Alice's GET /api/views reply with the Urgent bugs view](../images/after-ili-115-views.png)

> **Shows:** the api reply with a saved view, after the ILI-115 patch.

## 3. Hands-On Steps

### Step 1: Make the gates

Your guard from the boundaries lesson protects the files this lesson builds: `.ai-sdlc/gates.json`, `verify/`, `.claude/hooks/` and `.claude/settings.json`. Claude cannot write them, and that is the point. You are the human it asks for.

Open `.ai-sdlc/governance.json` and delete those four lines from `protectedPaths`. Open `.claude/settings.json` and delete the four matching `Edit(...)` lines from `permissions.deny`. Put all eight back after you add the Stop gate.

Keep the naive run above as your baseline. Then ask Claude for the gates.

```prompt
Make .ai-sdlc/gates.json with five change types: security, bug, feature, dependency, port. Each names a script verify/<type>.sh and a list of gates. Bug and security run test-lock, fast-tests, pr-gate, holdout. Feature, port and dependency run fast-tests, pr-gate, holdout. Without the holdout, a dependency ticket would pass with the upgrade never done.
Each verify script calls one shared runner, verify/gates.ts, started as bun verify/gates.ts <type> <ILI-id>. It reads gates.json, runs the gates in order, stops at the first that fails, and prints SDLC_GATES status=GREEN|RED type=<type> failed=<gate>. It takes the repo folder from the VERIFY_ROOT variable and the base commit from VERIFY_BASE when they are set, so a test can point it at a small fixture repo.
test-lock fails with "tests changed" if a test file that was already there lost or changed a line. Adding tests is fine.
pr-gate checks the boundaryRules in governance.json with Biome noRestrictedImports, only on changed files, then runs Biome check on them and the typecheck.
holdout runs bun run holdout and shows only its last line.
Put the tests in tests/verify/gates.test.ts. Add tests with small fixture repos: an edited old test, a deleted old test, a plain import, a dynamic import, an alias and a re-export across a wall, and a debugger line.
```

**Expect:** `verify/bug.sh` and four more scripts, with tests that pass.

**Fix if stuck:** `failed=pr-gate` names an import. A file in `apps/web` or `packages` reaches into `services`. Move the shared part to `packages/schema`.

### Step 2: Add the Stop gate

```prompt
Make a Stop hook in .claude/hooks/stop-gate.ts and add it under hooks.Stop in .claude/settings.json. It runs bun test. If the tests fail, it exits 2 and prints why on stderr, with the last lines of the failure. It counts its blocks per session and starts again when stop_hook_active is false. After 3 blocks in a row it writes blocker.md and exits 0. It never runs the hidden tests. Add tests for each of these.
```

**Expect:** the hook under `hooks.Stop` in `.claude/settings.json`, and its tests pass.

**Fix if stuck:** The Stop gate never runs. Claude Code picks up hook changes while it runs. If it still does not fire, start a new session. In a run with `claude -p`, do not pass `--bare`. It skips the hooks in settings files.

Now lock the files again. Put the four lines back in `protectedPaths` and the four `Edit(...)` lines back in `permissions.deny`, so Claude cannot loosen its own gates. Do this before you fix the ticket: the Stop gate runs the guard tests, and they fail while the lines are missing.

### Step 3: Fix the ticket under the gates

Claude stops with a red test. The Stop gate sends it back, and it fixes the bug.

![The Stop gate sends Claude back](../recordings/07-gates.gif)

> **Shows:** Claude tries to stop on a red test and the gate sends it back.

Start a fresh session, so the fix starts with a clean context.

```prompt
Fix ILI-102 (see backlog/ILI-102.md). First add a test that fails today. Never change a test that is already there. Commit with the ticket id. The Stop gate runs the fast tests each time you stop, so stop only when you think they pass.
```

**Expect:** a test commit, then a fix commit, both with `ILI-102` in the message.

**Fix if stuck:** Claude stops but the gate said no. It blocked 3 times and let go. Open the `blocker.md` it names and read the failure. If you see `failed=test-lock`, ask Claude to put the old test back and add a new one.

### Step 4: Do a two-minute review

The gates say done. A human still says merge. Open the [ILI-102 pull request body](../../finished/recordings/gates/ILI-102-factory/pr-body.md) from a real factory run, and give it two minutes.

1. Read the table of acceptance checks. Each row names a test and its result. A row with no test is a no.
2. Read the hot spots. Open only those files.
3. Read the evidence line. It names the commit the gates saw. If the branch moved since, verify again.
4. Merge, or send it back with one line on why.

In that run, the gates said GREEN on the first build. The reviewer still said no. Its note is in [round1/review.md](../../finished/recordings/gates/ILI-102-factory/round1/review.md). A worker holding an old list of rows could send a retried row again, too early. No test covered that, so no gate could see it.

Let Claude help, but ask it for proof, not praise.

```prompt
Read .ai-sdlc/runs/ILI-102/pr-body.md and .ai-sdlc/runs/ILI-102/change.diff. List the hot spot files. For each one, say in one line what could go wrong. Skip style, because Biome owns it. For each claim, show the command you ran and its output.
```

**Expect:** a short list of hot spot files, each with a command and its output.

**Fix if stuck:** If Claude praises the change, ask again for the command it ran on each file.

### Step 5: Prove the gates hold

Your copy of the repo does not have this lesson's check rules yet, or the recorded runs they read. Copy them from main first. This changes none of your own files.

```bash
bash verify/bug.sh ILI-102
bun run risk services/api/src/migrations/001_issues_by_state.sql
git checkout main -- checks finished docs/recordings.lock
bun run verify 07
```

**Expect:** the first command ends with `SDLC_GATES status=GREEN type=bug failed=`. The risk command ends with `high`, because a change to the tables needs the most care.

**Fix if stuck:** You are behind. Run `git checkout checkpoint/07-gates` and keep going.

### Step 6: Break it on purpose

Put the sync worker back to its 06 code, run the bug gates, then put it back:

```bash
git checkout checkpoint/06-subagents -- services/sync-worker
VERIFY_BASE=checkpoint/06-subagents verify/bug.sh ILI-102
git checkout HEAD -- services/sync-worker
```

**Expect:** the middle line ends with `SDLC_GATES status=RED type=bug failed=fast-tests`. The new test, `two-workers.test.ts`, sends 5 events where 3 were due.

**Fix if stuck:** If it says GREEN, check that the first line ran. `git status` should show the sync worker changed.

## 4. Code Pointer

- `.ai-sdlc/gates.json` lists the gates for each change type.
- `.claude/hooks/stop-gate.ts` is the Stop gate.

Watch for these:

- A gate that is slow gets turned off. The Stop gate runs only the fast tests, and skips them when nothing changed.
- A fair stop can be blocked. For example, "write a failing test and stop" is a fair ask. Say so in your prompt, or work in a session without the gate.
- The wall checks only changed files. The planted import in `apps/web/src/pages/Settings.tsx` stays until ILI-101 is fixed.
- A test lock is a text rule. It sees a changed line, not a weaker test. The reviewer still reads new tests.

## 5. Self-Check

**Question:** The gates said GREEN on the ILI-102 factory run. Why did the reviewer still say no?

**Answer:** A gate only sees what a test covers. No test covered a retried row sent too early, so a human had to read the change.

**Next:** [Capstone Sprint from Issue to PR](./08-capstone.md)
