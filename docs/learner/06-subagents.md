---
title: "Parallel Sub-Agents with Worktrees"
description: "Split one epic across a planner, builders that run at once in their own worktrees, and a reviewer that only reads."
---

# Parallel Sub-Agents with Worktrees

One agent with walls is safe, but it does one ticket at a time. This lesson splits the work. A planner plans, several builders build at once, and a reviewer checks each diff with fresh eyes.

## The problem

Start from `checkpoint/05-boundaries`. ILI-106 is already cut into three child tickets. Ask for speed.

```prompt
Build ILI-106a, ILI-106b and ILI-106c (see backlog/). They do not depend on each other, so use sub-agents to build them at the same time. Then merge the work, run bun run check, and commit.
```

Claude does start three sub-agents at once, each in its own worktree. The hidden tests even pass on the merge. Now look at how it got there.

- No one reviewed a single diff. The run itself listed behavior no ticket covers, such as an admin making someone an owner.
- Calls were denied, because a sub-agent in the background cannot stop and ask you.
- The worktrees sat inside the repo with their own copy of `biome.json`, so lint failed, and Claude deleted them to get past it.

A **sub-agent** is a helper Claude starts with its own fresh context, its own tools and its own instructions. A **worktree** is a second checkout of the same repo on its own branch, so two builders never edit the same files. Without named roles, a developer gets fast code no one checked. A lead cannot say which agent may write. A manager cannot trust that parallel means safe.

## What you build

- `.claude/agents/planner.md`: reads the tickets and writes a plan per ticket. Its tools are Read, Grep and Glob, so it cannot change a file.
- `.claude/agents/builder.md`: builds one ticket, test first, in its own worktree (`isolation: worktree`), with a turn cap (`maxTurns`).
- `.claude/agents/reviewer.md`: reads one diff with fresh context and ends with `VERDICT: clean` or `VERDICT: blocking`. It also only reads.
- In `.claude/settings.json`: `worktree.baseRef` set to `head`, so builders start from your commit, and `permissions.allow` for the few commands a builder runs.
- `.claude/agents/merge-resolver.md`: merges the clean branches one at a time, keeps both sides, and runs the tests. It has no Write tool.
- `.claude/agents/adversarial-tester.md`: sees only the spec and the diff, and writes new edge-case tests. It has no Edit tool, so it cannot change code.
- `.worktreeinclude`: the ignored files a new worktree may copy. It lists no env file.

ILI-106a is one of the epic's tickets. Today Gina, a guest, can change an issue, and it saves.

![Gina, a guest, sees Saved. after she changes a priority](../images/fault-ili-106-guest-edit.png)

## How it works

```mermaid
flowchart LR
  M[main session] --> P[planner: read only]
  P -- plan per ticket --> M
  M --> B1[builder: ILI-106a worktree]
  M --> B2[builder: ILI-106b worktree]
  M --> B3[builder: ILI-106c worktree]
  B1 -- branch --> R[reviewer: read only, fresh context]
  B2 -- branch --> R
  B3 -- branch --> R
  R -- VERDICT: clean --> G[merge one at a time, then bun run check]
  R -- VERDICT: blocking --> M
```

The main session is the only one that merges. Each part follows the official Claude Code advice for sub-agents.

- **Tools set the role.** A sub-agent with only Read, Grep and Glob cannot edit, whatever its prompt says. That is why the planner and reviewer can be trusted to only look.
- **Fresh context makes a fair review.** The reviewer never saw the builder's reasoning. It sees the ticket and the diff, like a person opening a pull request.
- **Worktrees keep builders apart.** Each builder gets its own branch under `.claude/worktrees/`. By default a worktree starts from the main branch. `"baseRef": "head"` makes it start from the commit you are on.
- **A tools line takes tool names only.** It cannot say "Bash, but only git merge". So the merge-resolver gets Bash, and `permissions.allow` decides which commands run. For example, `Bash(git merge *)` is allowed and `git push` is not.
- **A new worktree is a fresh checkout.** It has no `node_modules` and no env file. Claude Code copies only the ignored files that `.worktreeinclude` names. Ours names no secret, so the builder installs packages first. A sub-agent in a worktree also does not load that worktree's own CLAUDE.md or `.claude/rules/`, so put its rules in the agent file.
- **A builder in the background cannot ask.** Its permission prompts go to the main session. In a run with no one watching, there is no one to say yes, so the call is denied. List the commands a builder needs in `permissions.allow` before it starts.

## Build it

The planner plans three tickets, then three builders run at the same time.

![Three builders at once](../recordings/06-subagents.gif)

First, keep the naive run above as your baseline. Then make the three roles.

```prompt
Make three sub-agents in .claude/agents/.
planner.md: tools Read, Grep, Glob. It reads the tickets it is given and replies with a plan per ticket: files to change, tests to write first, order, risks, and how to prove it. Add a Parallel section that says which tickets touch the same file. Never read holdout/.
builder.md: tools Read, Grep, Glob, Edit, Write, Bash, isolation: worktree, maxTurns 40. It installs packages, writes the tests and checks they fail, changes only the planned files, runs bun run check, and commits with the ticket id. One command per Bash call, and it reads files with Read, not cat. It never merges, pushes or changes a test to pass.
reviewer.md: tools Read, Grep, Glob. It reviews one ticket's diff with fresh context: does each acceptance line have a test, did the change stay in scope, was a test weakened, is there a secret or role problem. At most five notes, then VERDICT: clean or VERDICT: blocking.
```

```prompt
In .claude/settings.json add "worktree": { "baseRef": "head" }, and add permissions.allow for Bash(bun install --frozen-lockfile), Bash(bun test *), Bash(bun run check *), Bash(bun run lint *), Bash(bun run typecheck *), Bash(git status *), Bash(git add *) and Bash(git commit *). Do not allow git log or git diff.
```

Now start a fresh session and run the whole flow.

```prompt
Use the planner sub-agent to plan ILI-106a, ILI-106b and ILI-106c (see backlog/). Honor blocked_by: start one builder sub-agent for ILI-106a first. When it finishes, save its branch diff to .ai-sdlc/runs/ILI-106a/diff.patch, give the ticket id and that file to the reviewer sub-agent, and merge the branch if the verdict is clean. Then start one builder for ILI-106b and one for ILI-106c, both in the same turn so they run at once. Review each the same way. Merge each clean branch one at a time; if a merge conflicts, give it to the merge-resolver sub-agent. Then run bun run check and say which branches were merged.
```

ILI-106b and ILI-106c are blocked by ILI-106a, so ILI-106a goes first, alone.
Then the other two run at the same time, each in its own worktree.
In our run, both added a route to `services/api/src/app.ts`, so the second merge had a conflict.
The merge-resolver kept both routes, and all 45 api tests passed.
The saved run is in `finished/recordings/subagents/ILI-106/ordered-run.jsonl`.

Next, port a package to Rust, and let a second sub-agent try to break the port.
The adversarial tester never sees the code base. It gets only the spec and the diff.

```prompt
Port ILI-104 (see backlog/ILI-104.md). Use the builder sub-agent to port packages/filter to a filter command in crates/ilinear-engine. When it finishes, save its branch diff to .ai-sdlc/runs/ILI-104/diff.patch and write the ticket's acceptance lines to .ai-sdlc/runs/ILI-104/spec.md. Then give only those two files to the adversarial-tester sub-agent, and fix anything its tests find. Merge the branch, then run bun scripts/parity.ts filter --count 1000 --seed 20261212 and cargo test --manifest-path crates/ilinear-engine/Cargo.toml, and commit.
```

For example, in our run the tester found a real bug.
A filter nested 101 levels deep failed in Rust but worked in TypeScript.
The Rust parser stops at 128 levels of brackets, and each filter level adds more than one.
The fix gave the engine its own limit of 1,000 levels.
The saved run is in `finished/recordings/subagents/ILI-104/`.

## Prove it

```bash
bun run verify 06
bun run holdout ILI-106
bun scripts/parity.ts filter --count 1000 --seed 20261212
```

Every line of the verify check says `PASS`. The hidden tests for ILI-106 pass on the merged work. The saved run shows ILI-106a built first, then ILI-106b and ILI-106c built at the same time, with a clean verdict for each.

## Stuck points

- **Claude does not use your agents.** Claude Code picks up agent file changes within a few seconds. If it still does not use one, start a new session and name the agent in your prompt, such as "use the planner sub-agent".
- **A builder says Bash was denied.** It ran a command that `permissions.allow` does not cover, often a chain like `cd x && cat y`. Every part of a chain must be allowed. Tell builders to run one command per call.
- **A builder cannot find a package.** A new worktree has no `node_modules`. The builder starts with `bun install --frozen-lockfile`.
- **The worktree has old code.** `worktree.baseRef` is missing, so it started from the main branch. Set it to `head`.
- **You are behind.** Run `git checkout checkpoint/06-subagents` and keep going.

## What to watch for

- Two builders on one file. For example, ILI-106b and ILI-106c both add a line to `services/api/src/app.ts`. The planner's Parallel section names that, so you merge one at a time.
- An allow rule is also a door. `bun test *` runs code the builder wrote, and that code could read any file. The guard still blocks a direct run of `holdout/`, but the strongest wall is the sandbox from Tool Boundaries and Safety Hooks.
- A clean review is not an approval. For example, ILI-106b changes `services/api/src/db.ts`, a high risk file, and governance asks for 2 approvals. In our run, Claude merged it anyway. A prompt cannot hold a merge. The factory's merge-approval gate can.
- A reviewer that can edit. If it can fix what it finds, it stops being a reviewer. Keep its tools to Read, Grep and Glob.
- Too many agents. Each one costs its own context. Split only work that truly does not depend on other work.

## Results

- The naive run started 3 sub-agents in one turn and the hidden tests passed. But 0 reviews ran and 4 calls were denied. <!-- run: 06-subagents-naive.json#measures/agents_in_one_turn #measures/reviewer_calls #measures/permission_denials -->
- The ordered run built the blocking ticket alone, then ran 2 builders at once. The reviewer gave 3 clean verdicts, one per ticket. <!-- run: 06-subagents-ordered.json#measures/builders_at_once #measures/reviews -->
- 1 of the 3 merges had a conflict. The merge-resolver fixed it, and 45 api tests passed. <!-- run: 06-subagents-ordered.json#measures/merge_conflicts #measures/merges #measures/api_tests_after_merge -->
- The adversarial tester wrote 28 edge-case tests, and 1 found a real bug. After the fix, all 1000 parity queries matched. <!-- run: 06-subagents-ili104.json#measures/tester_tests #measures/tester_failures_found #measures/parity_matches -->
- 5 calls were still denied, such as a chained `git checkout` the allow list does not cover. <!-- run: 06-subagents-ordered.json#measures/permission_denials -->

## Where to go next

The builders and the reviewer now work, but the agent still decides when it is done. Next, code decides: verify scripts, a gate that blocks a stop while tests fail, and a lock on test files. That is Deterministic Verification Gates.
