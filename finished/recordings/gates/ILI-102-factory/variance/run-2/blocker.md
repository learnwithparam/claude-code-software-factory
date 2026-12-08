# ILI-102 needs a human at review

## What was tried

- triage, round 1: done
- spec, round 1: done
- build, round 1: done
- verify, round 1: done
- review, round 1: changes
- build, round 2: done
- verify, round 2: done
- review, round 2: changes

## What failed

review asked for changes: 1. **The diff does not change behaviour, so no test would fail without it.** `services/sync-worker/src/outbox.ts:43` and `:52` are the only source change. They rename `result` to `outcome` and leave t

## One question for you

review stayed changes after 2 rounds of build. What should build do differently next time?

Answer with `bun bin/factory steer ILI-102 "<your hint>"`, then run it again.
