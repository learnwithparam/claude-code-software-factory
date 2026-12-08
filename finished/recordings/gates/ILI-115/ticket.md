---
id: ILI-115
title: Saved views and a Cmd+K command palette
type: feature
area: apps/web, services/api, packages/schema
lesson: Deterministic Verification Gates
holdout: holdout/ILI-115/
---

# ILI-115: Saved views and a Cmd+K command palette

Members rebuild the same filters every day. Let them save a filter as a named view and jump to any view or issue from a Cmd+K palette.

## Acceptance

- AC-1: POST /api/views saves a named filter for the member and replies 201. GET /api/views lists only that member's views
- AC-2: Cmd+K opens a palette that lists views and issues
- AC-3: The page has no console errors at 1440 and 375 wide
