---
id: ILI-107r
title: A CSV title must never run as a spreadsheet formula
type: security
area: services/api
lesson: Capstone Sprint from Issue to PR
holdout: holdout/ILI-107r/
blocked_by: ILI-107
---

# ILI-107r: A CSV title must never run as a spreadsheet formula

The review of ILI-107 found a gap. A title that starts with `=`, `+`, `-` or `@` runs as a formula when a lead opens the export in a spreadsheet. This ticket closes that gap, and its hidden test keeps it closed.

## Acceptance

- AC-1: A title that starts with `=`, `+`, `-` or `@` is exported with a `'` in front, so it reads as text
- AC-2: A plain title is exported as it is
