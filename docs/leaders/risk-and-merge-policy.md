# Risk and merge policy

Leaders fill in this sheet. Engineers then copy it into `.ai-sdlc/governance.json`.
The factory reads only that file, so a rule that is not in it does not hold.

Each row is one risk tier. Folders are the paths that belong to it.
Approvals is how many people must say yes before a merge.
The WIP limit is how many factory pull requests may be open at once.

| Tier | Folders | Approvals | WIP limit | Who merges |
|---|---|---|---|---|
| protected | | | | |
| high | | | | |
| medium | | | | |
| low | | | | |

For example, iLinear puts `services/api/src/secrets/**` in high with 2 approvals.
It puts `docs/**` in low with 1. The WIP limit is 3 for every tier.
A person always merges. The factory never does.

When you are done, check that every top folder of your repo is in some row.
`bun run verify 01` fails when one is missing.
