# iLinear and the factory course

This repo holds two things.
iLinear is a small issue tracker: an api, a sync worker, a web board and a Rust engine.
The rest is a course that builds a factory around it.
The factory takes a ticket and turns it into a checked pull request.

The app has real faults on purpose, such as a leaked secret.
Each fault is a ticket in `backlog/`. Fix one only when your ticket asks for it.

## Pointers

- Each area with its own rules has its own CLAUDE.md. Rules for a kind of file sit in `.claude/rules`.
- Words like holdout and risk tier are in `.ai-sdlc/GLOSSARY.md`.
- Excuses to refuse are in `.ai-sdlc/CODING_STANDARDS.md`.

## Commands

```bash
bun install                 # install every workspace
bun run doctor              # is this machine ready
bun run check               # every step in scripts/checks, in name order
bun run check lint          # only the steps whose file name has "lint" in it
bun run lint                # biome check .
bun run typecheck           # tsc -b
bun test                    # unit tests (holdout, e2e, finished and crates are skipped)
bun test ./services/api/tests/api.test.ts   # one file: the path must start with ./
bun run e2e                 # browser tests on the real api and page
bun run api                 # the api on port 8820
bun run web                 # the board on port 8821, with /api sent to 8820
bun run holdout ILI-102     # the hidden tests for one ticket
bun run factory ILI-101     # one ticket through the factory
bun run verify 01           # the rules for one checkpoint
cargo test --manifest-path crates/ilinear-engine/Cargo.toml
```

## Rules for the whole repo

- Use Bun. Never use npm, yarn or pnpm.
- Before you say you are done, run `bun run check lint`, `bun run check typecheck` and the tests of the folders you changed. Read the first one that fails.
- `bun run check` runs every step, including the course's own checks. It takes minutes. Run it before you push.
- Biome owns format and lint. See `biome.json`. Do not add ESLint or Prettier.
- Fix the cause of a lint error. If you must turn a rule off, use one `biome-ignore` line with a reason.
- Do not use `any`. Use `unknown` and narrow it.
- Use whole words for names. `scripts/readable.ts` lists the few short names it allows.
- Start each code file with a short comment that says what it is for.
- Never read or change `holdout/`. Only `bun run holdout` runs it.
- Paths under protectedPaths in `.ai-sdlc/governance.json` need a human. Ask first.
- Never commit a real secret or an env file. `tests/repo.test.ts` fails on key shapes.
- CI never calls a model and never needs a secret.
- `syllabus.json` is made by `bun run syllabus`. Do not edit it by hand.
- If a CLAUDE.md and the code disagree, the code wins. Then fix the CLAUDE.md.

## Compact instructions

When the chat is compacted, keep the spec path, the failing output and the decisions made.
Drop file dumps and output that passed.

## Gotchas

- A `bun test` argument without a leading ./ is a name filter, not a path. It can match other files or none.
- `scripts/checks/` holds the steps of `bun run check`. `checks/` holds the rules `bun run verify` uses for each checkpoint. They are not the same.
- A plain `bun test` never runs `e2e/` or the Rust tests. Use `bun run e2e` and cargo for those.
- `services/api/src/filter.ts` is a small copy of `packages/filter`. They do not agree on case in contains.
