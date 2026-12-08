# ILI-104 spec

Port `packages/filter` to `crates/ilinear-engine` as a `filter` command: it reads `{filter, issues}` JSON on stdin and prints the matching ids.

## Acceptance

- AC-1: 1,000 seeded random queries give the same ids in TypeScript and Rust
- AC-2: cargo test passes
