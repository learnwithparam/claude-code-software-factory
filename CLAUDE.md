# iLinear and the factory course

This repo holds two things.
iLinear is a small issue tracker: an api, a sync worker, a web board and a Rust engine.
The rest is a course that builds a factory around it.
The factory takes a ticket and turns it into a checked pull request.

The app has real faults on purpose, such as a leaked secret.
Each fault is a ticket in `backlog/`. Fix one only when your ticket asks for it.

## Where things are

- `services/api` is the api: Hono on bun:sqlite. `services/sync-worker` sends webhooks.
- `apps/web` is the board: Vite and React.
- `packages/schema` holds the Zod shapes. `packages/filter` runs issue filters.
- `crates/ilinear-engine` holds Rust ports of hot code.
- `factory` and `bin/factory` run the factory. `.ai-sdlc` holds its config.
- `scripts/checks` holds the steps of the check. `checks` holds the rules for each checkpoint.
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
bun run e2e                 # browser tests on the real api and page
bun run api                 # the api on port 3000
bun run web                 # the board, with /api sent to port 3000
bun run holdout ILI-102     # the hidden tests for one ticket
bun run factory ILI-101     # one ticket through the factory
bun run verify 01           # the rules for one checkpoint
cargo test --manifest-path crates/ilinear-engine/Cargo.toml
```

## Rules for the whole repo

- Use Bun. Never use npm, yarn or pnpm.
- Run `bun run check` before you say you are done. Read the first step that fails.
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

# Compact instructions

When the context is summarized, keep these:

- The current task: the ticket id, what it asks, and what is still left to do.
- Every file path you read or changed, with one line on why.
- Each choice made and the reason, above all a choice the user made.
- Failing output, word for word: the command, the first error, and its file and line.
- Which checks passed last, and which did not run.

Drop file dumps, passing output and paths you looked at and ruled out.
