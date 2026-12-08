---
paths:
  - "**/*.test.ts"
  - "**/tests/**"
---

# Tests

- Use `bun:test`. Do not add Jest or Vitest.
- One behavior per test. Name it for what it proves, like "a done issue leaves the board".
- Use a real fresh SQLite database and the real app. Do not mock bun:sqlite or the app.
- In api tests, use `freshApp` and `call` from `services/api/tests/helpers.ts`.
- Never commit `.skip`, `.only` or `.todo`. `scripts/no-fakes.ts` fails the check on them.
- Never sleep for a fixed time. Wait for the thing you need.
- A bug fix comes with a test that failed before the fix.
- A test is the spec. Do not change one to fit your code. Ask a human first.
- Never read or run files in `holdout/`. Only `bun run holdout` runs them.
