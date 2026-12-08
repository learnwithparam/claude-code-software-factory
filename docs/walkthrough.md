# One ticket from issue to pull request

This page follows one real run of the factory. Each board picture is drawn from that run's saved history. The ticket is ILI-107: export the board's issues to a CSV file.
Every block below is copied from the saved run in `finished/recordings/ILI-107/`. A test checks each line, so the page cannot drift from the run.

```mermaid
flowchart LR
  ticket[Ticket ILI-107] --> triage --> spec --> gate1{{Human approves the plan}}
  gate1 --> build --> verify --> review --> pr[Draft pull request]
  verify -- RED --> build
  review -- changes asked --> build
  pr --> gate2{{Human merges}}
```

You can replay this run on your own machine. It makes no model call:

```bash
git checkout checkpoint/08-capstone
bun run factory ILI-107 --replay
```

## The ticket

A lead wants to paste issue lists into a spreadsheet. The ticket names four checks the change must pass.

<!-- from: finished/recordings/ILI-107/ticket.md -->
```text
- AC-1: The CSV has a header row: key, title, state, priority, assignee, estimate. The assignee column holds the person's name, not their id
- AC-2: Only issues that match the filter are in the file
- AC-3: Commas, quotes and new lines inside a title are escaped
- AC-4: Issues from another workspace never appear
```

## Triage writes triage.json

Triage reads the ticket and the risk rules in `.ai-sdlc/governance.json`. It names the type, the risk and the files. It also lists what the ticket leaves open. No person can answer during the run, so it writes its best guess for each one, as an assumption. For example, it guessed the assignee column shows a name, not an id.

<!-- from: finished/recordings/ILI-107/triage.json -->
```json
  "type": "feature",
  "risk": "medium",
    "Assignee: the assignee column is the member's name from the members table, joined by assignee_id. A null assignee gives an empty cell.",
    "Escaping: a cell that contains a comma, double quote, CR or LF is wrapped in double quotes, and inner double quotes are doubled (RFC 4180). Rows end with CRLF, and the header is the first row.",
```

On the factory board, the run sits in Triage while the spec is written next.

![The factory board after triage: ILI-107 in the Triage column](images/factory-step-triage.png)

> **Shows:** ILI-107 in the Triage column, with the spec still to come.

## Spec writes spec.md

The spec ties each check to the test that will prove it. Then the factory stops. A human in the loop reads the plan and runs `--approve plan` before any code is written.

<!-- from: finished/recordings/ILI-107/spec.md -->
```markdown
- AC-1: The CSV has a header row: key, title, state, priority, assignee, estimate. The assignee column holds the person's name, not their id. Test: services/api/tests/issues-export.test.ts
- AC-4: Issues from another workspace never appear. Test: services/api/tests/issues-export.test.ts
- The cell text is not guarded against spreadsheet formulas (a title that starts with `=`). This is an open choice for a later ticket.
```

The board moves the run to Plan approval. It waits there until a person reads the spec and approves the plan. Start the board with `bun bin/factory board`. It prints a sign-in link. Open that link, click the run, and press Approve plan. The board saves your name with the approval.

![The ILI-107 run page after the spec: the plan waits for approval, with the spec open below](images/factory-step-plan.png)

> **Shows:** the run page. The plan waits for a human to approve it, with the spec open below.

## Build writes build.md

The builder works in its own branch. It writes the tests first and watches them fail. Then it writes the code. It also says where the code did not match the spec, and what it did about it.

<!-- from: finished/recordings/ILI-107/build.md -->
```markdown
Added `GET /api/issues/export.csv`. One test per AC in `services/api/tests/issues-export.test.ts`; each failed on an assertion (404) first, and all 4 pass now.
- `parseFilter` lives in `routes/issues.ts`, not `src/filter.ts` as the spec says, so the export reuses it from there. `src/filter.ts` is unchanged.
```

When the build is done, the run moves to Verifying. No person has to push it there.

![The factory board after the build: ILI-107 in the Verifying column](images/factory-step-build.png)

> **Shows:** ILI-107 in the Verifying column after the build.

## Verify writes evidence.json

Claude does not decide if the work passes. A script does. `verify/feature.sh` runs the fast tests, the import walls and the hidden tests the builder never saw.

<!-- from: finished/recordings/ILI-107/evidence.json -->
```json
  "status": "GREEN",
  "line": "SDLC_GATES status=GREEN type=feature failed=",
```

## Review writes review.md

A fresh session reads only the spec and the diff. It looks for what the tests miss. Here it passed the change, but it named the formula risk that the spec had left open.

<!-- from: finished/recordings/ILI-107/review.md -->
```markdown
1. The CSV is not protected against spreadsheet formula injection. A title starting with `=`, `+`, `-` or `@` is written as is. This is not in the acceptance lines, so it is not blocking.
VERDICT: clean
```

That note becomes a new ticket, ILI-107r, with its own hidden test. The next run must pass both. That is the ratchet: each gap a review finds becomes a check that stays.

## The pull request body

The last stage opens a draft pull request. Its body maps each check to its test, so a human can review it in two minutes.

<!-- from: finished/recordings/ILI-107/pr-body.md -->
```markdown
| AC-1 | `services/api/tests/issues-export.test.ts` | pass |
| AC-4 | `services/api/tests/issues-export.test.ts` | pass |
verify GREEN on 8ff5d90e3313: fast-tests, pr-gate, holdout
```

The factory stops here. Only a human merges, with Approve merge on the signed-in board.

![The factory board at the end: ILI-107 in PR open, waiting for a human to merge](images/factory-board.png)

> **Shows:** ILI-107 in PR open. Only a human can merge it.

## Where to go next

Work through the lessons in [docs/learner](learner/00-setup.md). The capstone lesson, Capstone Sprint from Issue to PR, has you run this flow on a ticket of your own.
