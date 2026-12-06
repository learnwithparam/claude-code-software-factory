// The Rust engine's own tests. Warnings count as errors, so the crate stays clean.
import { hasCargo, INSTALL_RUST } from "../parity/engine.ts";

if (!hasCargo()) {
  console.error(INSTALL_RUST);
  process.exit(1);
}
const run = Bun.spawnSync(
  ["cargo", "test", "--quiet", "--manifest-path", "crates/ilinear-engine/Cargo.toml"],
  {
    stdout: "inherit",
    stderr: "inherit",
    env: { ...process.env, RUSTFLAGS: "-D warnings" },
  },
);
process.exit(run.exitCode ?? 1);
