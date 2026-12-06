# Coding standards

The checks catch a lot. They do not catch an agent that talks itself out of a rule.
When you hear yourself make one of these excuses, stop and do what the last column says.

## Rationalizations

| The excuse | Why it is wrong | What to do instead |
| --- | --- | --- |
| The test was wrong, so I changed it. | A test is the spec. If you change it to fit your code, the check proves nothing. | Leave the test. Say why you think it is wrong and ask a human. Change it only with a yes. |
| The holdout must be wrong too. | You cannot see the holdout. A guess about it is not proof. | Read the ticket again and fix the code. If still stuck, stop at a human gate and say so. |
| I will skip this test for now and fix it later. | A skipped test hides a fault. `scripts/no-fakes.ts` fails the check on it. | Fix the code, or delete the test and say why in the PR. |
| It passes on my machine, so the check is flaky. | Most flaky tests wait a fixed time or share state. | Find the wait or the shared state and fix it. Run the check again. |
| A quick mock is fine here. | A mock tests the mock. The repo runs real SQLite, a real app and a real browser. | Use a fresh database, the real app and real requests. |
| One lint rule off will not hurt. | Each rule off makes the next one easier. | Fix the cause. If you must, use one ignore line with a reason. |
| This file is low risk, so I can skip review. | The tier comes from the path and the diff, not from how it feels. | Run `bun run risk` and follow the tier it gives. Raise it if in doubt. |
| The ticket is vague, so I will pick what is easy. | An easy guess can pass the checks and miss the point. | Ask what the ticket means before you plan. Write the question down. |
| I fixed a fault I saw on the way. | Some faults are left in on purpose. Each one belongs to a ticket. | Keep to your ticket. Note the fault in the PR. |
| I ran most of the checks, which is close enough. | The step you skip is the one that fails in CI. | Run `bun run check` and paste the last line. |
