// The Rust side of parity: build crates/ilinear-engine in a tree, ask what it supports, run it.
import { existsSync } from "node:fs";
import { join } from "node:path";

export const INSTALL_RUST = "cargo is not installed. Install Rust from rustup.rs, then run again.";

export function hasCargo(): boolean {
  return Bun.which("cargo") !== null;
}

function manifestIn(root: string): string {
  return join(root, "crates", "ilinear-engine", "Cargo.toml");
}

// Builds the release binary once and returns its path, or throws with cargo's own words.
export function buildEngine(root: string): string {
  if (!hasCargo()) throw new Error(INSTALL_RUST);
  const manifest = manifestIn(root);
  if (!existsSync(manifest)) throw new Error(`no Rust crate at ${manifest}`);
  const build = Bun.spawnSync(
    ["cargo", "build", "--release", "--quiet", "--manifest-path", manifest],
    {
      stdout: "pipe",
      stderr: "pipe",
    },
  );
  if (build.exitCode !== 0) throw new Error(`cargo build failed:\n${build.stderr.toString()}`);
  return join(root, "crates", "ilinear-engine", "target", "release", "ilinear-engine");
}

// The commands this build of the engine knows, from `ilinear-engine commands`.
export function supportedCommands(binary: string): string[] {
  const listing = Bun.spawnSync([binary, "commands"], { stdout: "pipe", stderr: "pipe" });
  if (listing.exitCode !== 0) throw new Error(`ilinear-engine commands failed: ${listing.stderr}`);
  const parsed = JSON.parse(listing.stdout.toString()) as { commands: string[] };
  return parsed.commands;
}

export type EngineRun = { code: number; stdout: string; stderr: string };

export function runEngine(binary: string, command: string, input: string): EngineRun {
  const run = Bun.spawnSync([binary, command], {
    stdin: Buffer.from(input),
    stdout: "pipe",
    stderr: "pipe",
  });
  return { code: run.exitCode ?? -1, stdout: run.stdout.toString(), stderr: run.stderr.toString() };
}
