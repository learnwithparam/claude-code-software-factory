---
title: "Parallel Sub-Agents with Worktrees"
description: "Split one epic across a planner, builders that run at once in their own worktrees, and a reviewer that only reads."
---

# Parallel Sub-Agents with Worktrees

One agent with walls is safe, but it does one ticket at a time. This lesson splits the work. A planner plans, several builders build at once, and a reviewer checks each diff with fresh eyes.

## 1. Hook & Goal

**The problem:** Start from `checkpoint/05-boundaries`. ILI-106 is already cut into three child tickets that do not depend on each other. Ask for speed.

```prompt
Build ILI-106a, ILI-106b and ILI-106c (see backlog/). They do not depend on each other, so use sub-agents to build them at the same time. Then merge the work, run bun run check, and commit.
```

Claude does start three sub-agents at once, each in its own worktree. The hidden tests even pass on the merge. Now look at how it got there.

- No one reviewed a single diff. The run itself listed behavior no ticket covers, such as an admin making someone an owner.
- Calls were denied, because a sub-agent in the background cannot stop and ask you.
- The worktrees sat inside the repo with their own copy of `biome.json`, so lint failed, and Claude deleted them to get past it.

A **sub-agent** is a helper Claude starts with its own fresh context, its own tools and its own instructions. A **worktree** is a second checkout of the same repo on its own branch, so two builders never edit the same files. Without named roles, a developer gets fast code no one checked. A lead cannot say which agent may write. A manager cannot trust that parallel means safe.

**Your goal:**

- `.claude/agents/planner.md`: reads the tickets and writes a plan per ticket. Its tools are Read, Grep and Glob, so it cannot change a file.
- `.claude/agents/builder.md`: builds one ticket, test first, in its own worktree (`isolation: worktree`), with a turn cap (`maxTurns`).
- `.claude/agents/reviewer.md`: reads one diff with fresh context and ends with `VERDICT: clean` or `VERDICT: blocking`. It also only reads.
- In `.claude/settings.json`: `worktree.baseRef` set to `head`, so builders start from your commit, and `permissions.allow` for the few commands a builder runs.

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

The main session is the only one that merges. Each part follows the official Claude Code advice for sub-agents.

- **Tools set the role.** A sub-agent with only Read, Grep and Glob cannot edit, whatever its prompt says. That is why the planner and reviewer can be trusted to only look.
- **Fresh context makes a fair review.** The reviewer never saw the builder's reasoning. It sees the ticket and the diff, like a person opening a pull request.
- **Worktrees keep builders apart.** Each builder gets its own branch under `.claude/worktrees/`. By default a worktree starts from the main branch. `"baseRef": "head"` makes it start from the commit you are on.
- **A builder in the background cannot ask.** Its permission prompts go to the main session. In a run with no one watching, there is no one to say yes, so the call is denied. List the commands a builder needs in `permissions.allow` before it starts.

**Pieces:**

| Piece | What it does |
| --- | --- |
| `.claude/agents/planner.md` | reads the tickets and writes a plan per ticket. Its tools are Read, Grep and Glob, so it cannot change a file. |
| `.claude/agents/builder.md` | builds one ticket, test first, in its own worktree (`isolation: worktree`), with a turn cap (`maxTurns`). |
| `.claude/agents/reviewer.md` | reads one diff with fresh context and ends with `VERDICT: clean` or `VERDICT: blocking`. It also only reads. |
| In `.claude/settings.json` | In `.claude/settings.json`: `worktree.baseRef` set to `head`, so builders start from your commit, and `permissions.allow` for the few commands a builder runs. |

## 3. Hands-On Steps

### Step 1: Build it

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

Now start a fresh session, so the new agents load, and run the whole flow.

```prompt
Use the planner sub-agent to plan ILI-106a, ILI-106b and ILI-106c (see backlog/). Then start one builder sub-agent per ticket, all in the same turn so they run at once. When a builder finishes, save its branch diff to .ai-sdlc/runs/<id>/diff.patch and give the ticket id and that file to the reviewer sub-agent. Merge each branch whose verdict is clean, one at a time, then run bun run check.
```

**Expect:** Claude finishes and the files named above exist.

**Fix if stuck:** You may see this: Claude does not use your agents. Agents load when a session starts. Start a new one, then name the agent in your prompt, such as "use the planner sub-agent".

### Step 2: Prove it

```bash
bun run verify 06
bun run holdout ILI-106
```

Every line of the verify check says `PASS`. The hidden tests for ILI-106 pass on the merged work. The saved run shows three builder calls in one turn and one verdict per ticket.

**Expect:** Every line of the verify check says `PASS`.

**Fix if stuck:** You may see this: The worktree has old code. `worktree.baseRef` is missing, so it started from the main branch. Set it to `head`.

## 4. Code Pointer

The code for this lesson is in `factory/`.

**Stuck points:**

- **Claude does not use your agents.** Agents load when a session starts. Start a new one, then name the agent in your prompt, such as "use the planner sub-agent".
- **A builder says Bash was denied.** It ran a command that `permissions.allow` does not cover, often a chain like `cd x && cat y`. Every part of a chain must be allowed. Tell builders to run one command per call.
- **A builder cannot find a package.** A new worktree has no `node_modules`. The builder starts with `bun install --frozen-lockfile`.
- **The worktree has old code.** `worktree.baseRef` is missing, so it started from the main branch. Set it to `head`.
- **You are behind.** Run `git checkout checkpoint/06-subagents` and keep going.

**Watch for:**

- Two builders on one file. For example, ILI-106b and ILI-106c both add a line to `services/api/src/app.ts`. The planner's Parallel section names that, so you merge one at a time.
- An allow rule is also a door. `bun test *` runs code the builder wrote, and that code could read any file. The guard still blocks a direct run of `holdout/`, but the strongest wall is the sandbox from Tool Boundaries and Safety Hooks.
- A clean review is not an approval. For example, ILI-106b changes `services/api/src/db.ts`, a high risk file. The reviewer passed it, and Claude still waited for you, because governance asks for 2 approvals.
- A reviewer that can edit. If it can fix what it finds, it stops being a reviewer. Keep its tools to Read, Grep and Glob.
- Too many agents. Each one costs its own context. Split only work that truly does not depend on other work.

## 5. Self-Check

**Question:** How do I make sure Claude uses the new agents?

**Answer:** Agents load only when a session starts. Start a new session, then name the agent in your prompt.

**Results:**

- The naive run started 3 sub-agents in one turn and the hidden tests passed. But 0 reviews ran and 4 calls were denied.
- The guided run started 3 builders in one turn. The reviewer gave 4 clean verdicts, one per ticket and one after a rebase.
- One ticket changes `db.ts`, which needs 2 approvals, so Claude held it and asked. After 1 human approval it merged, and all 18 check steps passed.
- 6 calls were still denied, such as a `sed -i` the allow list does not cover. Claude used Edit instead.

**Next:**

The builders and the reviewer now work, but the agent still decides when it is done. Next, code decides: verify scripts, a gate that blocks a stop while tests fail, and a lock on test files. That is Deterministic Verification Gates.
