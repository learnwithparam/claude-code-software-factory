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
| Ship a backlog issue to a verified PR | Capstone Sprint from Issue to PR | `checks/08-capstone.ts`, the replay ends in a draft PR | planned |
| Bring a Claude plan or an API key | Pre-work | `scripts/doctor.ts`, it checks sign in and warns on a key | built |
| Pre-wired starter repo | Pre-work | `checks/00-start.ts`, the app runs and the three planted defects fail | built |
