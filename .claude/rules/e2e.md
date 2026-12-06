---
paths:
  - "e2e/**"
---

# Browser tests

- Playwright runs the real api and the real board. Run it with `bun run e2e`.
- Import `test` from `e2e/fixtures.ts`. Its guard fails a test on a console error or a 4xx or 5xx reply.
- Never mock the network with `page.route`. Never wait with `waitForTimeout`. Wait for text or a role.
- Seed data through the api, not the database.
- The tests run at 1440 and 375 wide. Check both.
