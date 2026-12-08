# Glossary

Words the factory and the course use. Each one says where it lives in the code.

## handoff file

The file one stage writes and the next stage reads.
The stages talk only through these files, never through chat.
In `.ai-sdlc/workflows.json` each stage has an input and an output.
The chain is ticket, triage, spec, build, evidence, review, then the PR body.
`factory/schema.ts` fails the workflow when a stage reads a file the stage before it did not write.

## human gate

A stop where the factory waits for a person to sign off.
There are two: plan-approval after the spec stage, and merge-approval at the pr stage.
They are listed in `factory/schema.ts`. The factory never merges by itself.
This is not the same as needs_human. That is where a run parks when its loops run out.

## holdout

Hidden tests for one ticket, in `holdout/`, one folder per ticket.
The agent never reads them. Only `bun run holdout` runs them, outside the agent.
A holdout grades the work, so a fix that passes only the visible tests still fails.
`scripts/holdout-proof.ts` proves each one fails on the start tree and passes with its reference fix.

## checkpoint

A git tag that marks the finished state of one lesson. Its name is checkpoint, a slash, then the lesson number and slug.
Its rules live in `checks/`, one file per number. Run them with `bun run verify 01`.
`scripts/test-checkpoints.ts` proves each tag is honest.
Its rules fail on the tag before it and pass on its own tag.

## change type

What kind of change a ticket asks for: security, bug, feature, dependency or port.
It is the type field in the ticket frontmatter.
It picks the verify script and the gates the change must pass. See `factory/templates/gates.json`.
Every type but dependency must pass its holdout.

## risk tier

How careful a human must be with a change: low, medium, high or protected.
`.ai-sdlc/governance.json` gives each path a tier and says how many approvals each tier needs.
`factory/risk.ts` rates a change. It takes the highest file tier, then adds size and missing tests.
The agent may raise a tier. It may never lower one.

## workspace

One team's space in iLinear. Members, cycles, issues and webhooks all belong to one.
Every row has a `workspace_id`, and a member never sees another workspace's rows.
See the tables in `services/api/src/db.ts`.

## issue

One piece of work, with a key like ACME-4, a title, a state and a priority.
It carries a `version` number, so a save from an old copy can be refused.
See `packages/schema/src/index.ts`.

## issue state

Where an issue is: backlog, todo, in_progress, in_review, done or canceled.
The list is `IssueState` in `packages/schema/src/index.ts`. The board has one column per state.

## cycle

A stretch of time, with a start and an end, that a team plans issues into.
An issue points at at most one cycle with `cycle_id`.

## webhook

A URL a workspace gives us, so we can tell it each time an issue changes.
The api never calls it directly. It writes to the outbox instead.

## outbox

A table of messages still to send, one row per change and webhook.
`services/api/src/outbox.ts` writes the rows. `services/sync-worker` sends them and retries with backoff.
Each row should be sent once, even when two workers run.
