---
id: ILI-102
title: Webhook delivered twice when two sync-workers run
type: bug
area: services/sync-worker
lesson: Deterministic Verification Gates
holdout: holdout/ILI-102/
---

# ILI-102: Webhook delivered twice when two sync-workers run

Run two sync-workers and both pick the same outbox row. The customer gets the webhook twice. Each worker reads `pending` rows, then marks them `sending` in a second step, so both get there first.

## Acceptance

- AC-1: Two workers draining one outbox deliver each event exactly once
- AC-2: A failed delivery is retried later, not dropped
