# ADR 0001: one polyglot example app, iLinear

## Status

Accepted.

## Context

A factory needs real work to chew on. Toy repos make every gate look good.
Learners also need one app they can hold in their head for the whole course.

## Decision

Every lesson works on one app, iLinear, a small issue tracker.

- The api is Hono on bun:sqlite. The sync worker sends webhooks. The web app is Vite and React.
- Zod shapes in one schema package tie the three together.
- A Rust crate holds ports, so the factory meets a second language and toolchain.
- The backlog holds real tickets. Each ticket has a hidden test that grades it.

## Why

- One app means each lesson builds on the last one, with no new setup.
- Many parts mean the planner, builder and reviewer have real seams to split work on.
- Rust tickets show that gates and hooks are not tied to one language.
- Planted faults let a hidden test prove a fix, instead of a person saying it looks right.

## Costs

- Learners must install Rust for the port tickets. The doctor marks it optional.
- The repo is larger than a toy. CLAUDE.md and the specs lessons exist to tame that.
