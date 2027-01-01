# ILI-107 needs a human at verify

## What was tried

- triage, round 1: done
- spec, round 1: done
- build, round 1: done
- verify, round 1: red
- build, round 2: done
- verify, round 2: red

## What failed

verify RED: gate fast-tests failed (SDLC_GATES status=RED type=feature failed=fast-tests)

## One question for you

verify stayed red after 2 rounds of build. What should build do differently next time?

Answer with `bun bin/factory steer ILI-107 "<your hint>"`, then run it again.
