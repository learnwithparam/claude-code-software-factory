# The Rust engine

Fast Rust copies of TypeScript code that runs hot.
It is a CLI: one command per run, one JSON document on stdin, JSON on stdout.
Exit 0 means done, 1 means bad input and 2 means no such command. See `src/main.rs`.

## Rules

- A port adds one line to the command table in `src/lib.rs`. The table starts empty.
- Errors go through `EngineError` in `src/error.rs`, in plain words, with an exit code.
- Return a `Result` for anything that can fail. No `unwrap()` outside tests. No `unsafe`.
- Keep network and database code out.
- The only crate in use is serde_json. Give a reason before you add one.
- The TypeScript code is the truth. A port must match it byte for byte.

## Checks

`scripts/checks/45-cargo.ts` runs fmt, clippy and test. Warnings count as errors.
`scripts/checks/46-parity.ts` compares each port with the TypeScript code on random inputs.

```bash
cargo fmt --manifest-path crates/ilinear-engine/Cargo.toml
cargo clippy --all-targets --manifest-path crates/ilinear-engine/Cargo.toml
bun scripts/parity.ts all --count 200    # bun run nightly runs 1000
```

- Unit tests sit in the same file, under `mod tests`. Tests of the binary sit in `tests/cli.rs`.
- The whole crate is high risk in `.ai-sdlc/governance.json`.
