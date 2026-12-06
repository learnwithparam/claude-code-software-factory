# Your factory

Start your own factory from this folder. Copy it into a new git repo, then add the pieces below.

`bun assignment/check.ts <your repo>` tells you the first piece that is still missing.

## What the check looks for

1. `.ai-sdlc/workflows.json`: your stages and the edges between them.
2. `.ai-sdlc/governance.json`: your risk tiers and approval rules.
3. One run folder, `.ai-sdlc/runs/<ID>/`, from a real run, committed to git. It must hold:
   - `triage.json`
   - `spec.md`
   - `evidence.json` with status GREEN
   - `audit.jsonl`
   - `pr-body.md` that passes `bun factory/check-pr-body.ts`
4. The commits that `evidence.json` names must be in your git history, and the files it lists must match what git shows changed.

## A fair warning

The check is checked against git, not tamper-proof. It catches a missing step or a made-up commit. It cannot catch someone who rewrites both the commits and the evidence by hand.

## Where to start

Copy `factory/templates/workflows.json` and `factory/templates/governance.json` into `.ai-sdlc/`, then run `bun run factory <ID>`.
