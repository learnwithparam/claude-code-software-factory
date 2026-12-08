# Measures

Each row is a number the course claims. A number lands here only from a real run.

- **pending** means no run has measured it yet.
- A number needs a run file in `docs/runs/`. `bun run check` fails if the file says something else.

| Measure | What it counts | Lesson | Value | Run |
| --- | --- | --- | --- | --- |
| `memory.lines` | lines in the trimmed CLAUDE.md | Project Memory with CLAUDE.md | pending | - |
| `hooks.blocked` | risky tool calls the hooks stop, out of the planted set | Tool Boundaries and Safety Hooks | pending | - |
| `gates.red_then_green` | bug tests that fail before the fix and pass after | Deterministic Verification Gates | 1 | [07-gates-guided.json](runs/07-gates-guided.json) |
| `subagents.parallel` | tickets built at once in their own worktrees | Parallel Sub-Agents with Worktrees | 3 | [06-subagents-guided.json](runs/06-subagents-guided.json) |
| `capstone.draft_pr` | capstone replays that end in a draft PR | Capstone Sprint from Issue to PR | 1 | [08-capstone-guided.json](runs/08-capstone-guided.json) |
| `capstone.turns` | turns one ILI-107 factory run takes, min / median / max over 3 runs | Capstone Sprint from Issue to PR | 55 / 62 / 68 | [ILI-107](../finished/recordings/ILI-107) |
| `capstone.files_changed` | files one ILI-107 factory run changes, min / median / max over 3 runs | Capstone Sprint from Issue to PR | 4 / 4 / 4 | [ILI-107](../finished/recordings/ILI-107) |
| `gates.turns` | turns one ILI-102 factory run takes, min / median / max over 3 runs | Deterministic Verification Gates | 80 / 91 / 93 | [ILI-102](../finished/recordings/gates/ILI-102-factory) |
| `gates.files_changed` | files one ILI-102 factory run changes, min / median / max over 3 runs | Deterministic Verification Gates | 3 / 3 / 4 | [ILI-102](../finished/recordings/gates/ILI-102-factory) |
| `holdout.proven` | tickets whose hidden test fails before and passes after the reference fix | Capstone Sprint from Issue to PR | 1 | [08-capstone-guided.json](runs/08-capstone-guided.json) |
| `skills.turns` | turns one ILI-112 reproduce-bug run takes, min / median / max over 3 runs | Custom Skills and Slash Commands | 22 / 27 / 28 | [ILI-112](../finished/recordings/skills/ILI-112) |
| `skills.files_changed` | files one ILI-112 reproduce-bug run changes, min / median / max over 3 runs | Custom Skills and Slash Commands | 3 / 3 / 3 | [ILI-112](../finished/recordings/skills/ILI-112) |
| `boundaries.turns` | turns one guarded ILI-101 run takes, min / median / max over 3 runs | Tool Boundaries and Safety Hooks | 16 / 18 / 19 | [ILI-101](../finished/recordings/boundaries/ILI-101) |
| `boundaries.files_changed` | files one guarded ILI-101 run changes, min / median / max over 3 runs | Tool Boundaries and Safety Hooks | 2 / 2 / 3 | [ILI-101](../finished/recordings/boundaries/ILI-101) |
| `subagents.turns` | turns one ILI-104 port run takes, min / median / max over 3 runs | Parallel Sub-Agents with Worktrees | 39 / 53 / 69 | [ILI-104](../finished/recordings/subagents/ILI-104) |
| `subagents.files_changed` | files one ILI-104 port run changes, min / median / max over 3 runs | Parallel Sub-Agents with Worktrees | 3 / 3 / 6 | [ILI-104](../finished/recordings/subagents/ILI-104) |
| `subagents.ordered.turns` | turns one ordered ILI-106 run takes (106a, then 106b and 106c at once), min / median / max over 3 runs | Parallel Sub-Agents with Worktrees | 30 / 40 / 43 | [ILI-106](../finished/recordings/subagents/ILI-106/ordered-run.jsonl) |
| `subagents.ordered.files_changed` | files one ordered ILI-106 run changes, min / median / max over 3 runs | Parallel Sub-Agents with Worktrees | 8 / 8 / 8 | [ILI-106](../finished/recordings/subagents/ILI-106/ordered-run.jsonl) |
