// ILI-123: serde_json moves to the newest release and every output stays the same.
// Runs the grader's own parity harness (not the copy in the tree under test), so the bump
// cannot pass by loosening the comparison.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathIn, ROOT } from "../lib.ts";

// The newest serde_json on crates.io on 6 Dec 2026 (cargo search serde_json).
const NEWEST = "1.0.155";
const HARNESS = join(import.meta.dir, "..", "..", "scripts", "parity.ts");
const MANIFEST = pathIn("crates/ilinear-engine/Cargo.toml");
const SLOW = 600_000;

function output(command: string[]): { code: number; text: string } {
  const run = Bun.spawnSync(command, { stdout: "pipe", stderr: "pipe" });
  return { code: run.exitCode ?? -1, text: `${run.stdout}${run.stderr}` };
}

function lockedVersion(name: string): string {
  const lock = readFileSync(pathIn("crates/ilinear-engine/Cargo.lock"), "utf8");
  const entry = lock.match(new RegExp(`name = "${name}"\\nversion = "([^"]+)"`));
  return entry?.[1] ?? "missing";
}

// The commands the built engine knows. Building also proves the crate still compiles.
function supportedCommands(): string[] {
  const build = output(["cargo", "build", "--release", "--quiet", "--manifest-path", MANIFEST]);
  expect(build.code, `cargo build failed:\n${build.text}`).toBe(0);
  const binary = pathIn("crates/ilinear-engine/target/release/ilinear-engine");
  const listing = output([binary, "commands"]);
  return (JSON.parse(listing.text) as { commands: string[] }).commands;
}

test("AC-1: Cargo.lock holds the newest serde_json", () => {
  const version = lockedVersion("serde_json");
  expect(version, `Cargo.lock holds serde_json ${version}, not ${NEWEST}`).toBe(NEWEST);
});

test(
  "AC-2: cargo test passes",
  () => {
    const run = output(["cargo", "test", "--quiet", "--manifest-path", MANIFEST]);
    expect(run.code, `cargo test failed:\n${run.text}`).toBe(0);
  },
  SLOW,
);

// AC-3: the bump can land before or after the filter and canonical ports. A command that is
// not ported yet has no Rust output to keep the same, so for it this test checks only that the
// engine reports it as missing; the lockfile and cargo test parts above still run in full.
for (const command of ["filter", "canonical"]) {
  test(
    `AC-3: parity holds for ${command} when the engine has it`,
    () => {
      const supported = supportedCommands();
      if (!supported.includes(command)) {
        expect(supported).not.toContain(command);
        return;
      }
      const harness = ["bun", HARNESS, command, "--count", "1000", "--seed", "20261212"];
      const run = output([...harness, "--root", ROOT]);
      const line = run.text.match(/^PARITY \w+ \d+\/\d+$/m)?.[0] ?? "no PARITY line";
      expect(line, run.text.replace(line, "").trim()).toBe(`PARITY ${command} 1000/1000`);
    },
    SLOW,
  );
}
