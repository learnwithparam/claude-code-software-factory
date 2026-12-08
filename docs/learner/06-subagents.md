---
title: "Parallel Sub-Agents with Worktrees"
description: "Split one epic across a planner and builders that run at once. A reviewer that only reads checks each diff."
---

# Parallel Sub-Agents with Worktrees

## 1. Hook & Goal

**Where you are:** Hooks now refuse the moves that are never allowed, and log each one. But the factory still builds one ticket at a time.

**The problem:** One agent does one ticket at a time. Ask it for speed, and you get fast code that no one reviewed.

**Your goal:** A planner plans, builders build at once in their own worktrees, and a reviewer checks each diff with fresh eyes.

Start from `checkpoint/05-boundaries`. ILI-106 is already cut into three child tickets. Ask for speed.

```prompt
Build ILI-106a, ILI-106b and ILI-106c (see backlog/). They do not depend on each other, so use sub-agents to build them at the same time. Then merge the work, run bun run check, and commit.
```

Claude does start three sub-agents at once, each in its own worktree. The hidden tests even pass on the merge. Now look at how it got there.

- No one reviewed a single diff. The run itself listed behavior no ticket covers, such as an admin making someone an owner.
- Calls were denied, because a sub-agent in the background cannot stop and ask you.
- The worktrees sat inside the repo with their own copy of `biome.json`, so lint failed, and Claude deleted them to get past it.

A **sub-agent** is a helper Claude starts with its own fresh context, tools and instructions. A **worktree** is a second checkout of the same repo on its own branch, so two builders never edit the same files. Without named roles, a developer gets fast code no one checked. A lead cannot say which agent may write.

### What we measured

- The naive run started 3 sub-agents in one turn and the hidden tests passed. But 0 reviews ran and 4 calls were denied. <!-- run: 06-subagents-naive.json#measures/agents_in_one_turn #measures/reviewer_calls #measures/permission_denials -->
- The ordered run built the blocking ticket alone, then ran 2 builders at once. The reviewer gave 3 clean verdicts, one per ticket. <!-- run: 06-subagents-ordered.json#measures/builders_at_once #measures/reviews -->
- 1 of the 3 merges had a conflict. The merge-resolver fixed it, and 45 api tests passed. <!-- run: 06-subagents-ordered.json#measures/merge_conflicts #measures/merges #measures/api_tests_after_merge -->
- The adversarial tester wrote 28 edge-case tests, and 1 found a real bug. After the fix, all 1000 parity queries matched. <!-- run: 06-subagents-ili104.json#measures/tester_tests #measures/tester_failures_found #measures/parity_matches -->
- 5 calls were still denied, such as a chained `git checkout` the allow list does not cover. <!-- run: 06-subagents-ordered.json#measures/permission_denials -->

## 2. Picture & Mental Model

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

> **Shows:** the main session hands each ticket to a builder, and only it merges.

| Piece | What it does | Why you check it |
| --- | --- | --- |
| `.claude/agents/planner.md` | Writes a plan per ticket with Read, Grep and Glob only | It cannot change a file |
| `.claude/agents/builder.md` | Builds one ticket, test first, in its own worktree with a turn cap | Two builders never edit the same files |
| `.claude/agents/reviewer.md` | Reads one diff with fresh context and ends with a verdict | It never saw the builder's reasoning |
| `.claude/agents/merge-resolver.md` | Merges clean branches one at a time and runs the tests | It keeps both sides of a conflict |
| `.claude/agents/adversarial-tester.md` | Sees only the spec and the diff, and writes edge-case tests | It has no Edit tool, so it cannot change code |
| `.worktreeinclude` | Names the ignored files a new worktree may copy | It lists no env file |

Each part follows the official Claude Code advice for sub-agents.

- **Tools set the role.** A sub-agent with only Read, Grep and Glob cannot edit, whatever its prompt says.
- **Worktrees keep builders apart.** Each builder gets its own branch under `.claude/worktrees/`. `"baseRef": "head"` makes it start from the commit you are on.
- **A tools line takes tool names only.** So the merge-resolver gets Bash, and `permissions.allow` decides which commands run. For example, `Bash(git merge *)` is allowed and `git push` is not.
- **A new worktree is a fresh checkout.** It has no `node_modules` and no env file. Claude Code copies only the ignored files that `.worktreeinclude` names. A sub-agent in a worktree also does not load that worktree's own CLAUDE.md or `.claude/rules/`, so put its rules in the agent file.
- **A builder in the background cannot ask.** Its permission prompts go to the main session. With no one watching, the call is denied. List the commands a builder needs in `permissions.allow` first.

ILI-106a is one of the epic's tickets. Today Gina, a guest, can change an issue, and it saves.

![Gina, a guest, sees Saved. after she changes a priority](../images/fault-ili-106-guest-edit.png)

> **Shows:** a guest changes a priority and the app saves it.

## 3. Hands-On Steps

### Step 1: Make the roles

Keep the naive run above as your baseline. Your ask already built and committed the three tickets, so the later steps would find nothing to build. Put your branch back to where you started, then open a new `claude` session.

The three tickets at this checkpoint name an older route and status code than the hidden tests use. Take the final tickets from `main` and commit them, so every builder starts from them.

```bash
git checkout -f -B lesson-06 checkpoint/05-boundaries
git checkout main -- backlog
git commit -m "Use the final tickets"
```

Then make the roles.

```prompt
Make five sub-agents in .claude/agents/.
planner.md: tools Read, Grep, Glob. It reads the tickets it is given and replies with a plan per ticket: files to change, tests to write first, order, risks, and how to prove it. Add a Parallel section that says which tickets touch the same file. Never read holdout/.
builder.md: tools Read, Grep, Glob, Edit, Write, Bash, isolation: worktree, maxTurns 40. Its work is a numbered list that starts with: 1. Run `bun install --frozen-lockfile`. Then it writes the tests and checks they fail, changes only the planned files, runs bun run check, and commits with the ticket id. One command per Bash call, and it reads files with Read, not cat. It never merges, pushes or changes a test to pass.
reviewer.md: tools Read, Grep, Glob. It reviews one ticket's diff with fresh context: does each acceptance line have a test, did the change stay in scope, was a test weakened, is there a secret or role problem. At most five notes, then VERDICT: clean or VERDICT: blocking.
merge-resolver.md: tools Read, Grep, Glob, Edit, Bash. It merges the branches it is given one at a time with git merge --no-ff, keeps both sides of a conflict, runs bun test after each merge, and never pushes.
adversarial-tester.md: tools Read, Grep, Glob, Write. It sees only the spec and the diff. Write only new test files, and never change code.
```

**Expect:** three files in `.claude/agents/`, each with its own tools line.

**Fix if stuck:** Claude does not use your agents. Claude Code picks up agent file changes within a few seconds. If it still does not use one, start a new session and name the agent in your prompt.

### Step 2: Let builders start from your commit

Your guard protects `.claude/settings.json`, and the next prompts change it. You are the human it asks for. Open `.ai-sdlc/governance.json` and delete `.claude/settings.json` from `protectedPaths`. Open `.claude/settings.json` and delete the line `Edit(./.claude/settings.json)` from `permissions.deny`. You put both back before you prove it.

```prompt
In .claude/settings.json add "worktree": { "baseRef": "head" }, and add permissions.allow for Bash(bun install --frozen-lockfile), Bash(bun test *), Bash(bun run check *), Bash(bun run lint *), Bash(bun run typecheck *), Bash(git status *), Bash(git add *), Bash(git commit *) and Bash(git merge *). Do not allow git log or git diff. Also add a .worktreeinclude file that lists no env file.
```

**Expect:** `worktree.baseRef` is `head` and the allow list has those nine commands, and `.worktreeinclude` exists.

**Fix if stuck:** The worktree has old code. `worktree.baseRef` is missing, so it started from the main branch. Set it to `head`.

### Step 3: Run the whole flow

The planner plans three tickets, then builders run at the same time.

![Three builders at once](../recordings/06-subagents.gif)

> **Shows:** the planner's plan, then builders working at the same time.

Start a fresh session and run it.

```prompt
Use the planner sub-agent to plan ILI-106a, ILI-106b and ILI-106c (see backlog/). Honor blocked_by: start one builder sub-agent for ILI-106a first. When it finishes, save its branch diff to .ai-sdlc/runs/ILI-106a/diff.patch, give the ticket id and that file to the reviewer sub-agent, and merge the branch if the verdict is clean. Then start one builder for ILI-106b and one for ILI-106c, both in the same turn so they run at once. Review each the same way. Merge each clean branch one at a time; if a merge conflicts, give it to the merge-resolver sub-agent. Then run bun run check and say which branches were merged.
```

ILI-106b and ILI-106c are blocked by ILI-106a, so ILI-106a goes first, alone. In our run, both later tickets added a route to `services/api/src/app.ts`, so the second merge had a conflict. The merge-resolver kept both routes, and all 45 api tests passed.

**Expect:** a clean verdict for each ticket, and three merged branches. The saved run is in `finished/recordings/subagents/ILI-106/ordered-run.jsonl`.

**Fix if stuck:** A builder says Bash was denied. It ran a command that `permissions.allow` does not cover, often a chain like `cd x && cat y`. Tell builders to run one command per call.

**Fix if stuck:** The reviewer blocks a branch. Tell Claude to send that ticket back to its builder with the reviewer's note, review it again, then merge. Claude will not merge while your tree has loose changes. Tell it to merge anyway, since the loose changes are yours.

### Step 4: Port a package and try to break it

The adversarial tester never sees the code base. It gets only the spec and the diff.

```prompt
Port ILI-104 (see backlog/ILI-104.md). Use the builder sub-agent to port packages/filter to a filter command in crates/ilinear-engine. When it finishes, save its branch diff to .ai-sdlc/runs/ILI-104/diff.patch and write the ticket's acceptance lines to .ai-sdlc/runs/ILI-104/spec.md. Then give only those two files to the adversarial-tester sub-agent, and fix anything its tests find. Merge the branch, then run bun scripts/parity.ts filter --count 1000 --seed 20261212 and cargo test --manifest-path crates/ilinear-engine/Cargo.toml, and commit.
```

For example, in our run the tester found a real bug. A filter nested 101 levels deep failed in Rust but worked in TypeScript. The fix gave the engine its own limit of 1,000 levels.

**Expect:** new edge-case tests from the tester, and the saved run in `finished/recordings/subagents/ILI-104/`.

**Fix if stuck:** A builder cannot find a package. A new worktree has no `node_modules`. The builder starts with `bun install --frozen-lockfile`.

### Step 5: Prove it

First lock the file again. Put `.claude/settings.json` back in `protectedPaths` and the `Edit(./.claude/settings.json)` line back in `permissions.deny`.

Your copy of the repo does not have this lesson's check rules yet, or the recorded runs they read. Copy them from main first. This changes none of your own files.

```bash
git checkout main -- checks finished docs/recordings.lock
bun run verify 06
bun run holdout ILI-106
bun scripts/parity.ts filter --count 1000 --seed 20261212
```

**Expect:** every line of the verify check says `PASS`. The hidden tests for ILI-106 pass, and the parity line says 1000 of 1000 matched.

**Fix if stuck:** You are behind. Run `git checkout checkpoint/06-subagents` and keep going.

## 4. Code Pointer

- `.claude/agents/builder.md` holds the builder's tools, worktree and turn cap.
- `.claude/settings.json` holds `worktree.baseRef` and the allow list.

Watch for these:

- Two builders on one file. For example, ILI-106b and ILI-106c both add a line to `services/api/src/app.ts`. The planner's Parallel section names that.
- An allow rule is also a door. `bun test *` runs code the builder wrote. The strongest wall is the sandbox from Tool Boundaries and Safety Hooks.
- A clean review is not an approval. ILI-106b changes `services/api/src/db.ts`, a high risk file. In our run, Claude merged it anyway. Only the factory's merge-approval gate can hold a merge.
- A reviewer that can edit stops being a reviewer. Keep its tools to Read, Grep and Glob.
- Passing hidden tests is not the same as safe code. Our recorded fix lets an admin take the owner's role away, and lets a guest read the audit log. No test checked either one. The homework ticket [ILI-129](../../backlog/ILI-129.md) turns both into tests.

## 5. Self-Check

**Question:** Why can you trust the reviewer not to change the code?

**Answer:** Its tools are Read, Grep and Glob only. Tools set the role, whatever its prompt says.

**Next:** [Deterministic Verification Gates](./07-gates.md)
