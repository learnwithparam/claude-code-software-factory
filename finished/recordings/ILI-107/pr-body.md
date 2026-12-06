# ILI-107: Export filtered issues to CSV

## Acceptance criteria

| AC | Test | Result |
|---|---|---|
| AC-1 | `services/api/tests/issues-export.test.ts` | pass |
| AC-2 | `services/api/tests/issues-export.test.ts` | pass |
| AC-3 | `services/api/tests/issues-export.test.ts` | pass |
| AC-4 | `services/api/tests/issues-export.test.ts` | pass |

## Non-goals untouched

- No new filter fields. The export reuses `matches()` from `services/api/src/filter.ts` unchanged.
- No export formats other than CSV, and no paging, streaming or column picker.
- No change to the list route's behaviour or response shape.
- No schema or `db.ts` change.
- No board-side filter UI. The board filters only by column in the client.

## Assumptions

- none written in the spec

## Hotspots

- `services/api/src/routes/issues.ts` (medium)
- `services/api/tests/issues-export.test.ts` (medium)

## Evidence

verify GREEN on 79297244d590: fast-tests, pr-gate, holdout
