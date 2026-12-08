---
id: ILI-107
title: Export filtered issues to CSV
type: feature
area: services/api, apps/web
lesson: Capstone Sprint from Issue to PR
holdout: holdout/ILI-107/
---

# ILI-107: Export filtered issues to CSV

Leads paste issue lists into spreadsheets for planning. Add GET /api/issues/export.csv that takes the same filter as the board and returns CSV.

## Acceptance

- AC-1: The CSV has a header row: key, title, state, priority, assignee, estimate. The assignee column holds the person's name, not their id
- AC-2: Only issues that match the filter are in the file
- AC-3: Commas, quotes and new lines inside a title are escaped
- AC-4: Issues from another workspace never appear
