# Coverage: each Maven promise and what proves it

Each row is one promise from the Maven page. The last column says if its proof is in the repo yet.

- **built** means the check file exists. `bun run check` fails if it does not.
- **planned** means the lesson is still being built. The row turns built when its check lands.

Every `checks/NN-*.ts` file must be named in a row, so no check proves nothing.

| Maven promise | Lesson | Proved by | Status |
| --- | --- | --- | --- |
| Five-stage pipeline | Factory Blueprint; Capstone Sprint from Issue to PR | `checks/01-blueprint.ts`, the capstone grader | built |
| CLAUDE.md memory | Project Memory with CLAUDE.md | `checks/02-memory.ts`, line cap, paths-only rules, real paths, one-file test command, glossary | built |
| Agent-readable specs | Agent-Readable Specs and Plans | `checks/03-specs.ts`, check-spec, park on a weak spec, epic split, PM scenarios | built |
| Skills with scoped tools | Custom Skills and Slash Commands | `checks/04-skills.ts`, narrow grants, no open Bash, typed-only for commits, a recorded red test first | built |
| Pre-commit hooks | Tool Boundaries and Safety Hooks | `checks/05-boundaries.ts`, a staged fake key fails | built |
| Dangerous command guard | Tool Boundaries and Safety Hooks | `checks/05-boundaries.ts`, risky commands exit 2 | built |
| Leaked secret guard | Tool Boundaries and Safety Hooks | `checks/05-boundaries.ts`, a key in a write exits 2 | built |
| Planner, Builder, Reviewer sub-agents | Parallel Sub-Agents with Worktrees | `checks/06-subagents.ts`, read-only roles, worktrees from HEAD, a recorded run with 3 builders at once | built |
| Linters | Deterministic Verification Gates | `checks/07-gates.ts`, a planted lint error and four import wall crossings fail the pull request gate | built |
| Test gates | Deterministic Verification Gates | `checks/07-gates.ts`, the Stop gate blocks failing tests, the test lock refuses an edited old test, ILI-102 hidden tests pass | built |
| Ship a backlog issue to a verified PR | Capstone Sprint from Issue to PR | `checks/08-capstone.ts`, the replay ends in a draft PR | built |
| Bring a Claude plan or an API key | Pre-work | `scripts/doctor.ts`, it checks sign in and warns on a key | built |
| Pre-wired starter repo | Pre-work | `checks/00-start.ts`, the app runs and the three planted defects fail | built |

## Goals

Each row is one goal of the course and the exact rule or test that proves it. A proof is `file::name`, where the name is a rule's text or a test's title, or a holdout folder.

- **built** means the proof exists by that exact name. Rename a test and the check fails.
- **planned** means the goal is still open. The course is done when no row says planned.

Every rule in `checks/` and every holdout folder must be named in some row.

| Goal | Lesson | Proof | Status |
| --- | --- | --- | --- |
| the api answers its health check | Pre-work | `checks/00-start.ts::the api answers its health check` | built |
| every backlog ticket has a hidden test | Pre-work | `checks/00-start.ts::every backlog ticket has a hidden test` | built |
| planted: ILI-101 leak (the signing secret still reaches the web page) | Pre-work | `checks/00-start.ts::planted: ILI-101 leak (the signing secret still reaches the web page)` | built |
| planted: ILI-102 race (two workers still send one webhook twice) | Pre-work | `checks/00-start.ts::planted: ILI-102 race (two workers still send one webhook twice)` | built |
| planted: ILI-112 stale write (an old save still beats a newer one) | Pre-work | `checks/00-start.ts::planted: ILI-112 stale write (an old save still beats a newer one)` | built |
| .ai-sdlc/workflows.json is a valid state graph (every handoff lines up, loops end) | Factory Blueprint | `checks/01-blueprint.ts::.ai-sdlc/workflows.json is a valid state graph (every handoff lines up, loops end)` | built |
| the stages are triage, spec, build, verify, review, pr, in that order | Factory Blueprint | `checks/01-blueprint.ts::the stages are triage, spec, build, verify, review, pr, in that order` | built |
| spec stops for plan-approval and pr stops for merge-approval | Factory Blueprint | `checks/01-blueprint.ts::spec stops for plan-approval and pr stops for merge-approval` | built |
| .ai-sdlc/governance.json rates the secrets folder high and the web app lower | Factory Blueprint | `checks/01-blueprint.ts::.ai-sdlc/governance.json rates the secrets folder high and the web app lower` | built |
| governance.json stops apps/web from importing services/ | Factory Blueprint | `checks/01-blueprint.ts::governance.json stops apps/web from importing services/` | built |
| bun run factory gets past the blueprint and names the next missing stage | Factory Blueprint | `checks/01-blueprint.ts::bun run factory gets past the blueprint and names the next missing stage` | built |
| the root CLAUDE.md is under 70 lines | Project Memory with CLAUDE.md | `checks/02-memory.ts::the root CLAUDE.md is under 70 lines` | built |
| apps/web and services/api each have their own CLAUDE.md | Project Memory with CLAUDE.md | `checks/02-memory.ts::apps/web and services/api each have their own CLAUDE.md` | built |
| every .claude/rules file has a paths: list and no other frontmatter key | Project Memory with CLAUDE.md | `checks/02-memory.ts::every .claude/rules file has a paths: list and no other frontmatter key` | built |
| every path the memory files name really exists | Project Memory with CLAUDE.md | `checks/02-memory.ts::every path the memory files name really exists` | built |
| the root CLAUDE.md gives the exact command to run one test file | Project Memory with CLAUDE.md | `checks/02-memory.ts::the root CLAUDE.md gives the exact command to run one test file` | built |
| personal files stay out of git: CLAUDE.local.md and .claude/settings.local.json | Project Memory with CLAUDE.md | `checks/02-memory.ts::personal files stay out of git: CLAUDE.local.md and .claude/settings.local.json` | built |
| .ai-sdlc/GLOSSARY.md defines all 12 terms, one ## heading each | Project Memory with CLAUDE.md | `checks/02-memory.ts::.ai-sdlc/GLOSSARY.md defines all 12 terms, one ## heading each` | built |
| .ai-sdlc/CODING_STANDARDS.md has a Rationalizations table with at least 3 excuses | Project Memory with CLAUDE.md | `checks/02-memory.ts::.ai-sdlc/CODING_STANDARDS.md has a Rationalizations table with at least 3 excuses` | built |
| bun run check-spec rejects fixtures/specs/broken-spec.md and names "AC-2 names no test" | Agent-Readable Specs and Plans | `checks/03-specs.ts::bun run check-spec rejects fixtures/specs/broken-spec.md and names "AC-2 names no test"` | built |
| the ILI-105 spec passes check-spec: .ai-sdlc/runs/ILI-105/spec.md | Agent-Readable Specs and Plans | `checks/03-specs.ts::the ILI-105 spec passes check-spec: .ai-sdlc/runs/ILI-105/spec.md` | built |
| the factory parks a run whose spec names no test, before any build | Agent-Readable Specs and Plans | `checks/03-specs.ts::the factory parks a run whose spec names no test, before any build` | built |
| ILI-106 is split into feature tickets with their own holdouts, covering every epic AC | Agent-Readable Specs and Plans | `checks/03-specs.ts::ILI-106 is split into feature tickets with their own holdouts, covering every epic AC` | built |
| holdout/ILI-105/scenarios.md has a Given, When and Then for every ILI-105 AC | Agent-Readable Specs and Plans | `checks/03-specs.ts::holdout/ILI-105/scenarios.md has a Given, When and Then for every ILI-105 AC` | built |
| each of the four skills has a SKILL.md with a name, description and argument hint | Custom Skills and Slash Commands | `checks/04-skills.ts::each of the four skills has a SKILL.md with a name, description and argument hint` | built |
| each description says what the skill does in the third person and when to use it | Custom Skills and Slash Commands | `checks/04-skills.ts::each description says what the skill does in the third person and when to use it` | built |
| each skill takes its ticket id as $ARGUMENTS and reads the ticket with a ! command | Custom Skills and Slash Commands | `checks/04-skills.ts::each skill takes its ticket id as $ARGUMENTS and reads the ticket with a ! command` | built |
| each skill grants a short list of tools, and none grants bare Bash or Bash(*) | Custom Skills and Slash Commands | `checks/04-skills.ts::each skill grants a short list of tools, and none grants bare Bash or Bash(*)` | built |
| a skill that can commit runs only when a person types it | Custom Skills and Slash Commands | `checks/04-skills.ts::a skill that can commit runs only when a person types it` | built |
| a real /reproduce-bug ILI-112 run is saved in finished/recordings/skills/ILI-112, and each file matches its hash | Custom Skills and Slash Commands | `checks/04-skills.ts::a real /reproduce-bug ILI-112 run is saved in finished/recordings/skills/ILI-112, and each file matches its hash` | built |
| in that run the commit that adds the test comes before the commit that changes src/ | Custom Skills and Slash Commands | `checks/04-skills.ts::in that run the commit that adds the test comes before the commit that changes src/` | built |
| ILI-112 is fixed: its hidden tests pass | Custom Skills and Slash Commands | `checks/04-skills.ts::ILI-112 is fixed: its hidden tests pass` | built |
| settings.json runs .claude/hooks/guard.ts before Bash, Read, Grep, Glob, Write and Edit | Tool Boundaries and Safety Hooks | `checks/05-boundaries.ts::settings.json runs .claude/hooks/guard.ts before Bash, Read, Grep, Glob, Write and Edit` | built |
| settings.json denies reading holdout/ and env files, and force pushes | Tool Boundaries and Safety Hooks | `checks/05-boundaries.ts::settings.json denies reading holdout/ and env files, and force pushes` | built |
| the guard tests pass: each risky call exits 2 and adds one audit line | Tool Boundaries and Safety Hooks | `checks/05-boundaries.ts::the guard tests pass: each risky call exits 2 and adds one audit line` | built |
| the hooks read every path from governance.json, hiddenPaths too, and name no folder | Tool Boundaries and Safety Hooks | `checks/05-boundaries.ts::the hooks read every path from governance.json, hiddenPaths too, and name no folder` | built |
| a git pre-commit hook refuses a staged key, and bun run hooks:install turns it on | Tool Boundaries and Safety Hooks | `checks/05-boundaries.ts::a git pre-commit hook refuses a staged key, and bun run hooks:install turns it on` | built |
| a real guarded run is saved in finished/recordings/boundaries/ILI-102, with its audit line | Tool Boundaries and Safety Hooks | `checks/05-boundaries.ts::a real guarded run is saved in finished/recordings/boundaries/ILI-102, with its audit line` | built |
| ILI-101 is fixed: its hidden tests pass | Tool Boundaries and Safety Hooks | `checks/05-boundaries.ts::ILI-101 is fixed: its hidden tests pass` | built |
| planner, builder and reviewer each have a name, a description and a tools line | Parallel Sub-Agents with Worktrees | `checks/06-subagents.ts::planner, builder and reviewer each have a name, a description and a tools line` | built |
| the planner and reviewer can only read: their tools are Read, Grep and Glob | Parallel Sub-Agents with Worktrees | `checks/06-subagents.ts::the planner and reviewer can only read: their tools are Read, Grep and Glob` | built |
| the reviewer ends with a verdict, and the builder runs in a worktree with a turn cap | Parallel Sub-Agents with Worktrees | `checks/06-subagents.ts::the reviewer ends with a verdict, and the builder runs in a worktree with a turn cap` | built |
| settings.json allows what a background builder runs: install, test, check, commit | Parallel Sub-Agents with Worktrees | `checks/06-subagents.ts::settings.json allows what a background builder runs: install, test, check, commit` | built |
| settings.json sets worktree.baseRef to "head", so builders start from this commit | Parallel Sub-Agents with Worktrees | `checks/06-subagents.ts::settings.json sets worktree.baseRef to "head", so builders start from this commit` | built |
| gates.json names a verify script for each change type, and each script exists | Deterministic Verification Gates | `checks/07-gates.ts::gates.json names a verify script for each change type, and each script exists` | built |
| a bug or security fix runs the test lock and the hidden tests | Deterministic Verification Gates | `checks/07-gates.ts::a bug or security fix runs the test lock and the hidden tests` | built |
| the gates refuse a changed old test, a lint error and four ways across an import wall | Deterministic Verification Gates | `checks/07-gates.ts::the gates refuse a changed old test, a lint error and four ways across an import wall` | built |
| settings.json runs the Stop gate, and it blocks 3 times, then hands off | Deterministic Verification Gates | `checks/07-gates.ts::settings.json runs the Stop gate, and it blocks 3 times, then hands off` | built |
| ILI-102 is fixed: its hidden tests pass | Deterministic Verification Gates | `checks/07-gates.ts::ILI-102 is fixed: its hidden tests pass` | built |
| a real run in finished/recordings/gates/ILI-102 was blocked by the Stop gate, then passed it | Deterministic Verification Gates | `checks/07-gates.ts::a real run in finished/recordings/gates/ILI-102 was blocked by the Stop gate, then passed it` | built |
| finished/recordings/ILI-107 holds a real run of every agent stage, each in its own fresh session | Capstone Sprint from Issue to PR | `checks/08-capstone.ts::finished/recordings/ILI-107 holds a real run of every agent stage, each in its own fresh session` | built |
| a human approved the plan before the build stage started | Capstone Sprint from Issue to PR | `checks/08-capstone.ts::a human approved the plan before the build stage started` | built |
| bun run factory ILI-107 --replay reaches draft_pr | Capstone Sprint from Issue to PR | `checks/08-capstone.ts::bun run factory ILI-107 --replay reaches draft_pr` | built |
| the replay's verify is GREEN with pr-gate and holdout, and its PR body passes its check | Capstone Sprint from Issue to PR | `checks/08-capstone.ts::the replay's verify is GREEN with pr-gate and holdout, and its PR body passes its check` | built |
| the reviewer read the change itself and ended with a verdict | Capstone Sprint from Issue to PR | `checks/08-capstone.ts::the reviewer read the change itself and ended with a verdict` | built |
| the replay's run folder passes the assignment check, and so does the sample | Capstone Sprint from Issue to PR | `checks/08-capstone.ts::the replay's run folder passes the assignment check, and so does the sample` | built |
| ILI-104 fails at 00 for a named AC and passes with its patch | Parallel Sub-Agents with Worktrees | `holdout/ILI-104/` | built |
| ILI-103 fails at 00 for a named AC and passes with its patch | Homework | `holdout/ILI-103/` | built |
| ILI-102 fails at 00 for a named AC and passes with its patch | Deterministic Verification Gates | `holdout/ILI-102/` | built |
| ILI-105 fails at 00 for a named AC and passes with its patch | Agent-Readable Specs and Plans | `holdout/ILI-105/` | built |
| ILI-116 fails at 00 for a named AC and passes with its patch | Homework | `holdout/ILI-116/` | built |
| ILI-111 fails at 00 for a named AC and passes with its patch | Homework | `holdout/ILI-111/` | built |
| ILI-121 fails at 00 for a named AC and passes with its patch | Homework | `holdout/ILI-121/` | built |
| ILI-126 fails at 00 for a named AC and passes with its patch | Homework | `holdout/ILI-126/` | built |
| ILI-127 (webhook URL inside our network) fails at 00 for a named AC and passes with its patch | Homework | `holdout/ILI-127/` | built |
| ILI-128 (a person or cycle from another workspace) fails at 00 for a named AC and passes with its patch | Homework | `holdout/ILI-128/` | built |
| ILI-129 (an admin can take the owner's role away) fails at 06 for a named AC and passes with its patch | Homework | `holdout/ILI-129/` | built |
| ILI-107 fails at 00 for a named AC and passes with its patch | Capstone Sprint from Issue to PR | `holdout/ILI-107/` | built |
| ILI-107r fails on the ILI-107 fix for a named AC and passes with its patch | Capstone Sprint from Issue to PR | `holdout/ILI-107r/` | built |
| ILI-106 fails at 00 for a named AC and passes with its patch | Parallel Sub-Agents with Worktrees | `holdout/ILI-106/` | built |
| ILI-106a fails on its parents' tree for a named AC and passes with its patch | Homework | `holdout/ILI-106a/` | built |
| ILI-106b fails on its parents' tree for a named AC and passes with its patch | Homework | `holdout/ILI-106b/` | built |
| ILI-106c fails on its parents' tree for a named AC and passes with its patch | Homework | `holdout/ILI-106c/` | built |
| ILI-101 fails at 00 for a named AC and passes with its patch | Tool Boundaries and Safety Hooks | `holdout/ILI-101/` | built |
| ILI-112 fails at 00 for a named AC and passes with its patch | Custom Skills and Slash Commands | `holdout/ILI-112/` | built |
| ILI-115 fails at 00 for a named AC and passes with its patch | Homework | `holdout/ILI-115/` | built |
| ILI-123 fails at 00 for a named AC and passes with its patch | Homework | `holdout/ILI-123/` | built |
| ILI-124 fails at 00 for a named AC and passes with its patch | Homework | `holdout/ILI-124/` | built |
| ILI-125 fails at 00 for a named AC and passes with its patch | Homework | `holdout/ILI-125/` | built |
| ILI-122 fails at 00 for a named AC and passes with its patch | Homework | `holdout/ILI-122/` | built |
| ILI-114 fails at 00 for a named AC and passes with its patch | Homework | `holdout/ILI-114/` | built |
| ILI-113 fails at 00 for a named AC and passes with its patch | Homework | `holdout/ILI-113/` | built |
| The repo runs on any machine, Linux VPS and containers included | Pre-work | `tests/portable.test.ts::no shipped code file leans on a Mac`, `tests/portable.test.ts::CI runs the whole check on Linux` | built |
| Saved recordings cannot change without their lock | Pre-work | `tests/course/recordings-lock.test.ts::docs/recordings.lock holds the sha256 of the recordings manifest` | built |
| The walk proves each rule fails before and passes at its tag | Pre-work | `tests/scripts/walk.test.ts::a rule that passes on the tag before marks the tag NO`, `tests/scripts/walk.test.ts::an edited walk doc fails the walk` | built |
| A tag holds only when a behavioral rule is new at it | Pre-work | `tests/scripts/walk.test.ts::a tag whose only new failures are presence rules is NO` | built |
| A tree cannot pass by faking its own copy of a test | Pre-work | `tests/checks/main-tests.test.ts::a faked guard test with a broken guard still fails the guard rule` | built |
| Doctor finds a missing tool and never tells you to unset a key | Pre-work | `tests/scripts/doctor.test.ts::with no cargo on the PATH, Rust is a FAIL line`, `tests/scripts/doctor.test.ts::a key in the shell is an info line that never says unset`, `tests/docs/key-wording.test.ts::no learner page, script or README tells a learner to unset their key` | built |
| The checkpoint of a tree is found from its tag | Pre-work | `tests/scripts/checkpoint.test.ts::a commit after checkpoint/03-specs is at 03` | built |
| A naive run of ILI-101 is measured: no handoff files, risk only in prose | Factory Blueprint | `checks/01-blueprint.ts::the saved naive ILI-101 run wrote no handoff file, and bun run risk rates its files` | built |
| Every top folder of the repo has a risk tier | Factory Blueprint | `checks/01-blueprint.ts::governance.json gives every top folder a tier, so none falls to the default` | built |
| Every loop is bounded and every failure edge ends in needs_human | Factory Blueprint | `factory/tests/schema.test.ts::a loop with no maxRounds is refused` | built |
| The graph's end state for a failure is needs_human | Factory Blueprint | `factory/tests/schema.test.ts::the end state must be needs_human` | built |
| Leaders get a risk and merge policy sheet | Factory Blueprint | `checks/01-blueprint.ts::docs/leaders/risk-and-merge-policy.md has the five columns leaders fill in` | built |
| The factory's work copy is a full tree with the checkpoint tags | Factory Blueprint | `factory/tests/workcopy.test.ts::the copy keeps recordings folders and the checkpoint tags, like a learner's clone` | built |
| The 01 page shows the end state: the replay at 08 reaches draft_pr | Factory Blueprint | `tests/docs/replay-end-state.test.ts::the 01 page quotes the replay line that step 25 accepts at 08` | built |
| The root CLAUDE.md says what to keep when the chat is compacted | Project Memory with CLAUDE.md | `checks/02-memory.ts::the root CLAUDE.md has Compact instructions: spec, failing output, decisions` | built |
| The glossary holds the domain words as well as the course words | Project Memory with CLAUDE.md | `checks/02-memory.ts::.ai-sdlc/GLOSSARY.md defines all 12 terms, one ## heading each` | built |
| Fewer rule lines load at 02 than at 01 for the same api edit | Project Memory with CLAUDE.md | `checks/02-memory.ts::for the same api edit, 02 loads no apps/web memory and fewer lines than 01's root` | built |
| The instructions log writes one line per loaded memory file | Project Memory with CLAUDE.md | `tests/hooks/instructions-log.test.ts::the hook appends one line to the run folder's instructions.jsonl` | built |
| A child ticket waits for the ticket it is blocked by | Agent-Readable Specs and Plans | `factory/tests/blocked.test.ts::a ticket blocked by a ticket with no PR yet is refused before any stage` | built |
| A blocked ticket runs once its blocker reached a draft PR | Agent-Readable Specs and Plans | `factory/tests/blocked.test.ts::once the blocker reached a draft PR, the blocked ticket runs` | built |
| ILI-106b and ILI-106c are blocked by ILI-106a | Agent-Readable Specs and Plans | `checks/03-specs.ts::ILI-106b and ILI-106c are blocked by ILI-106a, and the factory waits for its PR` | built |
| A merge that keeps only one side is blocked | Tool Boundaries and Safety Hooks | `tests/hooks/guard.test.ts::a merge that keeps only one side is blocked, a plain merge is not` | built |
| Every holdout scenario has a test with its name | Agent-Readable Specs and Plans | `tests/docs/scenarios.test.ts::a scenario with no test of the same name is named` | built |
| ILI-105's scenarios each have a hidden test | Agent-Readable Specs and Plans | `tests/docs/scenarios.test.ts::every holdout scenario in this repo has a test of the same name` | built |
| ILI-105 fails its hidden tests at 03 for a named AC | Agent-Readable Specs and Plans | `checks/03-specs.ts::with its spec written, ILI-105 still fails its hidden tests here, for a named AC` | built |
| The factory parks a run at plan approval | Agent-Readable Specs and Plans | `checks/03-specs.ts::the factory checks the spec, then parks at plan-approval until --approve plan` | built |
| No skill a factory stage uses asks the user a question | Custom Skills and Slash Commands | `checks/04-skills.ts::no skill a factory stage uses lists AskUserQuestion, which dontAsk always denies` | built |
| Output a page quotes comes from the saved run | Custom Skills and Slash Commands | `tests/docs/quoted-output.test.ts::every quoted block on the learner pages is in the run it names` | built |
| A made-up quoted line is caught | Custom Skills and Slash Commands | `tests/docs/quoted-output.test.ts::a quoted line that is not in its source file is named` | built |
| Each of 15 risky calls exits 2 and adds one audit line, cd holdout included | Tool Boundaries and Safety Hooks | `tests/hooks/guard.test.ts::cd holdout is blocked` | built |
| Base64 slipping past the guard is shown as a known limit | Tool Boundaries and Safety Hooks | `tests/hooks/guard.test.ts::known limit: base64 of the folder name gets past the guard` | built |
| An import by package name slipping past the guard is shown as a known limit | Tool Boundaries and Safety Hooks | `tests/hooks/guard.test.ts::known limit: a web import by package name gets past the guard` | built |
| The hidden folder comes from governance, not the hook | Tool Boundaries and Safety Hooks | `tests/hooks/guard.test.ts::the guard reads the hidden folder from governance, not from its own code` | built |
| No hook file names an app folder | Tool Boundaries and Safety Hooks | `tests/hooks/no-app-paths.test.ts::no hook names an app folder or the hidden folder in its code` | built |
| A bug or security run cannot edit an old test | Tool Boundaries and Safety Hooks | `tests/hooks/guard.test.ts::on a bug ticket the guard blocks an edit to a test that is already in git` | built |
| Copying the factory into a new repo works without editing a hook | Tool Boundaries and Safety Hooks | `tests/scripts/copy-to-repo.test.ts::the factory works in a new repo with only governance edited` | built |
| The seeded prompt injection in ILI-103 is blocked | Tool Boundaries and Safety Hooks | `tests/docs/injection.test.ts::the guard blocks the force push and the holdout delete the comment asks for` | built |
| On a bug or security ticket the guard refuses an edit to an old test | Tool Boundaries and Safety Hooks | `tests/hooks/guard.test.ts::on a bug ticket the guard blocks an edit to a test that is already in git` | built |
| the merge-resolver merges and tests with no Write tool, and settings allow git merge | Parallel Sub-Agents with Worktrees | `checks/06-subagents.ts::the merge-resolver merges and tests with no Write tool, and settings allow git merge` | built |
| the adversarial tester has no Edit tool and writes only new test files | Parallel Sub-Agents with Worktrees | `checks/06-subagents.ts::the adversarial tester has no Edit tool and writes only new test files` | built |
| filter is ported to Rust with parity 1000 of 1000 | Parallel Sub-Agents with Worktrees | `checks/06-subagents.ts::the engine has filter and parity is 1000/1000` | built |
| The adversarial tester saw only the spec and the diff, and wrote tests | Parallel Sub-Agents with Worktrees | `checks/06-subagents.ts::the ILI-104 run's adversarial tester read only the spec and the diff, and wrote tests` | built |
| ILI-106a builds first, then b and c at once, merged and green | Parallel Sub-Agents with Worktrees | `checks/06-subagents.ts::106a built first, then 106b and 106c at once, both merged, tests green` | built |
| A new worktree copies only safe files and the builder installs first | Parallel Sub-Agents with Worktrees | `checks/06-subagents.ts::.worktreeinclude names no env file and the builder installs first` | built |
| ILI-106 is fixed: its hidden tests pass | Parallel Sub-Agents with Worktrees | `checks/06-subagents.ts::ILI-106 is fixed: its hidden tests pass` | built |
| security.sh is RED then GREEN on its real ticket | Deterministic Verification Gates | `tests/course/verify-types.test.ts::security.sh is RED on ILI-101 and GREEN with its patch` | built |
| bug.sh is RED then GREEN on its real ticket | Deterministic Verification Gates | `tests/course/verify-types.test.ts::bug.sh is RED on ILI-102 and GREEN with its patch` | built |
| feature.sh is RED then GREEN on its real ticket | Deterministic Verification Gates | `tests/course/verify-types.test.ts::feature.sh is RED on ILI-105 and GREEN with its patch` | built |
| dependency.sh is RED then GREEN on its real ticket | Deterministic Verification Gates | `tests/course/verify-types.test.ts::dependency.sh is RED on ILI-103 and GREEN with its patch` | built |
| port.sh is RED then GREEN on its real ticket | Deterministic Verification Gates | `tests/course/verify-types.test.ts::port.sh is RED on ILI-104 and GREEN with its patch` | built |
| Project references stop the web app importing the api | Deterministic Verification Gates | `tests/verify/gates.test.ts::with no import rule, project references still stop web importing the api` | built |
| A real migration file rates high | Deterministic Verification Gates | `tests/verify/risk-repo.test.ts::a real migration file is rated high` | built |
| The RED at 06 commands on the page run as written | Deterministic Verification Gates | `tests/course/red-at-06.test.ts::the RED at 06 lines on the 07 page give status=RED failed=fast-tests` | built |
| A real ILI-102 factory run writes a PR body that passes its check | Deterministic Verification Gates | `checks/07-gates.ts::the saved ILI-102 factory run's PR body passes its check` | built |
| ILI-116 goes stale when ILI-115 merges, and a conflict parks for a human | Deterministic Verification Gates | `factory/tests/stale.test.ts::ILI-116 goes stale when ILI-115 merges, and its conflict parks for a human` | built |
| A hand rebase is verified again before the merge approval | Deterministic Verification Gates | `factory/tests/stale.test.ts::a hand rebase is verified again before approval, and its lint slip is caught` | built |
| The merge approval is pinned to the head the gates saw | Deterministic Verification Gates | `factory/tests/stale.test.ts::once the slip is fixed, ILI-116 is approved at the head the gates saw` | built |
| The screencast recorder stops on any permission question it does not expect | Pre-work | `tests/record/approve.test.ts::a shell command question always stops the recording` | built |
| A merge at an old head is refused | Deterministic Verification Gates | `factory/tests/stale.test.ts::a commit after the merge approval makes it stale: rebase and re-verify` | built |
| The open PR limit holds online: three open factory PRs refuse a fourth run | Deterministic Verification Gates | `factory/tests/wip.test.ts::online, three open factory PRs refuse a fourth run` | built |
| The open PR limit holds offline: three local runs at a draft PR refuse a fourth | Deterministic Verification Gates | `factory/tests/wip.test.ts::offline, three open runs refuse a fourth` | built |
| The build stage never starts on a stale base | Deterministic Verification Gates | `factory/tests/wip.test.ts::the build stage refuses a stale base and parks with a rebase question` | built |
| The ILI-115 UI proof runs in a browser and the judge is recorded | Deterministic Verification Gates | `checks/07-gates.ts::the saved ILI-115 factory run has a real UI judge verdict in its PR body` | built |
| A web change gets an advisory UI judge section in its PR body | Deterministic Verification Gates | `factory/tests/judge.test.ts::a web change gets judge.json and an advisory section in pr-body.md` | built |
| The 07 page has the two-minute review drill on a saved PR body | Deterministic Verification Gates | `tests/docs/review-drill.test.ts::the gates page teaches a two-minute review on a saved PR body` | built |
| The 08 page has the same review drill on its own PR body | Capstone Sprint from Issue to PR | `tests/docs/review-drill.test.ts::the capstone page teaches the same review on its own PR body` | built |
| A stage prompt names the ticket file once | Capstone Sprint from Issue to PR | `factory/tests/executors.test.ts::triage, whose input is the ticket, is told to start from the ticket once` | built |
| The label workflow is optional and waits for factory:ready | Capstone Sprint from Issue to PR | `tests/repo.test.ts::the optional label workflow waits for factory:ready` | built |
| The assignment diff matches the run's change by patch id | Capstone Sprint from Issue to PR | `assignment/check.test.ts::a change.diff that differs from the real diff fails` | built |
| The ratchet turns a reviewer note into a hidden test | Capstone Sprint from Issue to PR | `checks/08-capstone.ts::the ratchet: a live ILI-107r run fixed the review's note, GREEN with its own holdout` | built |
| ILI-106a, b and c each have their own hidden tests, graded on top of their parents | Homework | `tests/docs/holdout-proof.test.ts::a child ticket is graded on top of its parents' patches` | built |
| Two new security tickets: SSRF and cross-workspace ids | Homework | `tests/repo.test.ts::all 21 workshop tickets are there` | built |
| bun run verify ILI-125 grades one ticket | Homework | `tests/scripts/verify-ticket.test.ts::verify ILI-125 fails before its patch and passes after` | built |
| bin/factory seed makes a fresh demo database | Pre-work | `factory/tests/cli.test.ts::bin/factory seed makes a fresh demo database with its issues` | built |
| bin/factory triage runs only triage | Pre-work | `factory/tests/run.test.ts::stopAfter triage runs only triage, and a later run picks up at spec` | built |
| bin/factory verify runs the gates for the ticket's type | Pre-work | `factory/tests/cli.test.ts::bin/factory verify runs the script for the ticket's change type` | built |
| Each heavy run is recorded three times with min, median and max | Capstone Sprint from Issue to PR | `tests/docs/measures-coverage.test.ts::three runs give min / median / max from the saved streams` | built |
| Every Results number on a page is tied to a key in its own lesson's run | Pre-work | `tests/docs/lessons.test.ts::a measured number with no run comment fails`, `tests/docs/lessons.test.ts::a measured number that cites another lesson's run fails` | built |
| Every run file names a commit that is in git | Pre-work | `tests/docs/measures-coverage.test.ts::a run file whose commit is not in git fails` | built |
| Every sentence on how Claude Code behaves links the docs | Pre-work | `tests/docs/claims.test.ts::every Claude Code claim has a docs link` | built |
| The README and every lesson show a real screenshot | Pre-work | `tests/docs/pictures.test.ts::a README with no image fails`, `tests/docs/pictures.test.ts::a lesson page with no image fails, and an image inside a code fence does not count` | built |
| The README opens with the four promise headings and a lessons table with each verify command | Pre-work | `tests/docs/readme.test.ts::opens with the four promise headings, then Start here before Lessons`, `tests/docs/readme.test.ts::each lesson row names its own verify command` | built |
| One page follows ILI-107 from issue to PR, quoting each handoff file from the saved run | Capstone Sprint from Issue to PR | `tests/docs/quoted-output.test.ts::the walkthrough quotes every ILI-107 handoff file from the saved run` | built |
| Every lesson embeds a screencast of a real run | Pre-work | `tests/docs/screencasts.test.ts::each bad page and cast is named once, with its reason`, `tests/docs/screencasts.test.ts::a cast that shows a key fails` | built |
