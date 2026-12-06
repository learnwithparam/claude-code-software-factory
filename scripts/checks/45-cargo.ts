// The Rust engine: rustfmt owns its layout, clippy its lints, cargo test its behaviour.
// Warnings count as errors, so the crate stays clean.
import { hasCargo, INSTALL_RUST } from "../parity/engine.ts";

if (!hasCargo()) {
  console.error(INSTALL_RUST);
  process.exit(1);
}

const MANIFEST = ["--manifest-path", "crates/ilinear-engine/Cargo.toml"];
const STEPS = [
  ["cargo", "fmt", ...MANIFEST, "--check"],
  ["cargo", "clippy", "--quiet", "--all-targets", ...MANIFEST],
  ["cargo", "test", "--quiet", ...MANIFEST],
];

for (const step of STEPS) {
  const run = Bun.spawnSync(step, {
    stdout: "inherit",
    stderr: "inherit",
    env: { ...process.env, RUSTFLAGS: "-D warnings" },
  });
  if (run.exitCode !== 0) {
    console.error(`${step.slice(0, 2).join(" ")} failed.`);
    process.exit(1);
  }
}
