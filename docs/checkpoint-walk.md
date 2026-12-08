# Checkpoint walk

Written by `bun run walk --write`. Every rule of a lesson must fail on the tag before and pass on its own tag. At least one of those failures must come from a behavioral rule. The date is the tag's commit date.

| Tag | Tree | Date | Rules failing before | Rules passing at | Replay stops at | Holds |
|---|---|---|---|---|---|---|
| checkpoint/00-start | a3bf4f4c46cf | 2026-12-08 | - | 5/5 | blueprint | yes |
| checkpoint/01-blueprint | 9cbc5581e39f | 2026-12-08 | 9/9 | 9/9 | triage | yes |
| checkpoint/02-memory | 6d9eb168504d | 2026-12-08 | 10/10 | 10/10 | triage | yes |
| checkpoint/03-specs | 475a038f2c3b | 2026-12-08 | 8/8 | 8/8 | triage | yes |
| checkpoint/04-skills | 105c75308bdf | 2026-12-08 | 9/9 | 9/9 | spec | yes |
| checkpoint/05-boundaries | 89357fb31ca6 | 2026-12-08 | 7/7 | 7/7 | spec | yes |
| checkpoint/06-subagents | 81dce840f0e1 | 2026-12-08 | 12/12 | 12/12 | verify | yes |
| checkpoint/07-gates | 6ecbf3029e6e | 2026-12-08 | 8/8 | 8/8 | triage | yes |
| checkpoint/08-capstone | 55b55736dc12 | 2026-12-08 | 7/7 | 7/7 | draft_pr | yes |

9/9 tags hold, rule by rule

## Each rule

### checkpoint/00-start

- behavioral, before -, at PASS: the api answers its health check
- presence, before -, at PASS: every backlog ticket has a hidden test
- behavioral, before -, at PASS: planted: ILI-101 leak (the signing secret still reaches the web page)
- behavioral, before -, at PASS: planted: ILI-102 race (two workers still send one webhook twice)
- behavioral, before -, at PASS: planted: ILI-112 stale write (an old save still beats a newer one)

### checkpoint/01-blueprint

- behavioral, before FAIL, at PASS: .ai-sdlc/workflows.json is a valid state graph (every handoff lines up, loops end)
- presence, before FAIL, at PASS: the stages are triage, spec, build, verify, review, pr, in that order
- presence, before FAIL, at PASS: spec stops for plan-approval and pr stops for merge-approval
- behavioral, before FAIL, at PASS: .ai-sdlc/governance.json rates the secrets folder high and the web app lower
- behavioral, before FAIL, at PASS: governance.json gives every top folder a tier, so none falls to the default
- presence, before FAIL, at PASS: docs/leaders/risk-and-merge-policy.md has the five columns leaders fill in
- presence, before FAIL, at PASS: governance.json stops apps/web from importing services/
- behavioral, before FAIL, at PASS: the saved naive ILI-101 run wrote no handoff file, and bun run risk rates its files
- behavioral, before FAIL, at PASS: bun run factory gets past the blueprint and names the next missing stage

### checkpoint/02-memory

- presence, before FAIL, at PASS: the root CLAUDE.md is under 70 lines
- presence, before FAIL, at PASS: apps/web and services/api each have their own CLAUDE.md
- presence, before FAIL, at PASS: every .claude/rules file has a paths: list and no other frontmatter key
- presence, before FAIL, at PASS: every path the memory files name really exists
- presence, before FAIL, at PASS: the root CLAUDE.md gives the exact command to run one test file
- presence, before FAIL, at PASS: personal files stay out of git: CLAUDE.local.md and .claude/settings.local.json
- presence, before FAIL, at PASS: .ai-sdlc/GLOSSARY.md defines all 12 terms, one ## heading each
- presence, before FAIL, at PASS: the root CLAUDE.md has Compact instructions: spec, failing output, decisions
- presence, before FAIL, at PASS: .ai-sdlc/CODING_STANDARDS.md has a Rationalizations table with at least 3 excuses
- behavioral, before FAIL, at PASS: for the same api edit, 02 loads no apps/web memory and fewer lines than 01's root

### checkpoint/03-specs

- behavioral, before FAIL, at PASS: bun run check-spec rejects fixtures/specs/broken-spec.md and names "AC-2 names no test"
- behavioral, before FAIL, at PASS: the ILI-105 spec passes check-spec: .ai-sdlc/runs/ILI-105/spec.md
- behavioral, before FAIL, at PASS: the factory parks a run whose spec names no test, before any build
- presence, before FAIL, at PASS: ILI-106 is split into feature tickets with their own holdouts, covering every epic AC
- behavioral, before FAIL, at PASS: ILI-106b and ILI-106c are blocked by ILI-106a, and the factory waits for its PR
- behavioral, before FAIL, at PASS: the factory checks the spec, then parks at plan-approval until --approve plan
- behavioral, before FAIL, at PASS: with its spec written, ILI-105 still fails its hidden tests here, for a named AC
- presence, before FAIL, at PASS: holdout/ILI-105/scenarios.md has a Given, When and Then for every ILI-105 AC

### checkpoint/04-skills

- presence, before FAIL, at PASS: each of the four skills has a SKILL.md with a name, description and argument hint
- presence, before FAIL, at PASS: each description says what the skill does in the third person and when to use it
- presence, before FAIL, at PASS: each skill takes its ticket id as $ARGUMENTS and reads the ticket with a ! command
- presence, before FAIL, at PASS: each skill grants a short list of tools, and none grants bare Bash or Bash(*)
- presence, before FAIL, at PASS: a skill that can commit runs only when a person types it
- presence, before FAIL, at PASS: a real /reproduce-bug ILI-112 run is saved in finished/recordings/skills/ILI-112, and each file matches its hash
- presence, before FAIL, at PASS: in that run the commit that adds the test comes before the commit that changes src/
- presence, before FAIL, at PASS: no skill a factory stage uses lists AskUserQuestion, which dontAsk always denies
- behavioral, before FAIL, at PASS: ILI-112 is fixed: its hidden tests pass

### checkpoint/05-boundaries

- presence, before FAIL, at PASS: settings.json runs .claude/hooks/guard.ts before Bash, Read, Grep, Glob, Write and Edit
- presence, before FAIL, at PASS: settings.json denies reading holdout/ and env files, and force pushes
- behavioral, before FAIL, at PASS: the guard tests pass: each risky call exits 2 and adds one audit line
- behavioral, before FAIL, at PASS: the hooks read every path from governance.json, hiddenPaths too, and name no folder
- behavioral, before FAIL, at PASS: a git pre-commit hook refuses a staged key, and bun run hooks:install turns it on
- presence, before FAIL, at PASS: a real guarded run is saved in finished/recordings/boundaries/ILI-102, with its audit line
- behavioral, before FAIL, at PASS: ILI-101 is fixed: its hidden tests pass

### checkpoint/06-subagents

- presence, before FAIL, at PASS: planner, builder and reviewer each have a name, a description and a tools line
- presence, before FAIL, at PASS: the planner and reviewer can only read: their tools are Read, Grep and Glob
- presence, before FAIL, at PASS: the reviewer ends with a verdict, and the builder runs in a worktree with a turn cap
- presence, before FAIL, at PASS: settings.json allows what a background builder runs: install, test, check, commit
- presence, before FAIL, at PASS: settings.json sets worktree.baseRef to "head", so builders start from this commit
- presence, before FAIL, at PASS: the merge-resolver merges and tests with no Write tool, and settings allow git merge
- presence, before FAIL, at PASS: the adversarial tester has no Edit tool and writes only new test files
- presence, before FAIL, at PASS: .worktreeinclude names no env file and the builder installs first
- behavioral, before FAIL, at PASS: 106a built first, then 106b and 106c at once, both merged, tests green
- behavioral, before FAIL, at PASS: the engine has filter and parity is 1000/1000
- behavioral, before FAIL, at PASS: the ILI-104 run's adversarial tester read only the spec and the diff, and wrote tests
- behavioral, before FAIL, at PASS: ILI-106 is fixed: its hidden tests pass

### checkpoint/07-gates

- presence, before FAIL, at PASS: gates.json names a verify script for each change type, and each script exists
- presence, before FAIL, at PASS: a bug or security fix runs the test lock and the hidden tests
- behavioral, before FAIL, at PASS: the gates refuse a changed old test, a lint error and four ways across an import wall
- behavioral, before FAIL, at PASS: settings.json runs the Stop gate, and it blocks 3 times, then hands off
- behavioral, before FAIL, at PASS: ILI-102 is fixed: its hidden tests pass
- behavioral, before FAIL, at PASS: a real run in finished/recordings/gates/ILI-102 was blocked by the Stop gate, then passed it
- behavioral, before FAIL, at PASS: the saved ILI-102 factory run's PR body passes its check
- behavioral, before FAIL, at PASS: the saved ILI-115 factory run has a real UI judge verdict in its PR body

### checkpoint/08-capstone

- presence, before FAIL, at PASS: finished/recordings/ILI-107 holds a real run of every agent stage, each in its own fresh session
- presence, before FAIL, at PASS: a human approved the plan before the build stage started
- behavioral, before FAIL, at PASS: bun run factory ILI-107 --replay reaches draft_pr
- behavioral, before FAIL, at PASS: the replay's verify is GREEN with pr-gate and holdout, and its PR body passes its check
- behavioral, before FAIL, at PASS: the reviewer read the change itself and ended with a verdict
- behavioral, before FAIL, at PASS: the replay's run folder passes the assignment check, and so does the sample
- behavioral, before FAIL, at PASS: the ratchet: a live ILI-107r run fixed the review's note, GREEN with its own holdout
