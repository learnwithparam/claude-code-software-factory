# The filter package

A filter is a small JSON tree, not text. A node is an and, an or, or a field check.
A field check has a field, an op and a value. The ops are eq, neq, in, gt, lt and contains.
The `Filter` type and `FilterSchema` live in `packages/schema`.

## Rules

- All the code is in `src/index.ts`. Keep it pure: no files, no network, no clock.
- The comment at the top of `src/index.ts` spells out every rule. The Rust engine ports from it.
- Change a rule, the top comment and `tests/filter.test.ts` in the same change.
- This file is the truth for parity. `scripts/parity/truth.ts` loads it for the filter command.
- The api has its own small copy in `services/api/src/filter.ts`. Do not assume they agree.
