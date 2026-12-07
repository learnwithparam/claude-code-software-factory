# ILI-107r build

## Changed

- `services/api/src/csv.ts`: new `guardFormula` puts `'` in front of a value that starts with `=`, `+`, `-` or `@`. `escapeField` and `toCsv` are unchanged.
- `services/api/src/routes/issues.ts`: the export route calls `guardFormula` on the title cell only. `toCsv` then quotes as before.
- `services/api/tests/csv-formula.test.ts` (new): AC-1 for each of the four characters, AC-1 with a comma (prefixed, then quoted), and AC-2 for a plain title.

## Checks

- The new tests failed on assertions before the fix (5 fail, the plain-title test passed). They pass now.
- `bun test ./services/api`: 33 pass.
- `bun run check lint` and `bun run check typecheck`: ok.

## Assumptions

- Tests are in a new file, not `api.test.ts` as the plan says. The test-lock hook blocked the edit to the existing file, so I did not edit it. A new file adds tests and changes none. A person may move them.
- I did not run `bun run holdout ILI-107r`, which plan step 6 asks for. The builder rules forbid it, so the verify stage must run it.
- I kept the spec's choice: the prefix is a new function and does not go into `escapeField`. If the hidden test calls `escapeField` directly, it will fail, and the prefix would have to move there.
- Leading whitespace before the character, and an empty title, get no prefix.
