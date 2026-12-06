// ILI-104: the Rust filter command matches packages/filter
// Runs the grader's own parity harness (scripts/parity.ts next to this holdout folder, not the
// copy in the tree under test), so a port cannot pass by loosening the comparison. The harness
// loads the TypeScript source of truth and builds the Rust crate from ROOT.
import { expect, test } from "bun:test";
import { join } from "node:path";
import { pathIn, ROOT } from "../lib.ts";

const HARNESS = join(import.meta.dir, "..", "..", "scripts", "parity.ts");
const QUERIES = "1000";
const SEED = "20261212";
const SLOW = 600_000;

function output(command: string[]): { code: number; text: string } {
  const run = Bun.spawnSync(command, { stdout: "pipe", stderr: "pipe" });
  return { code: run.exitCode ?? -1, text: `${run.stdout}${run.stderr}` };
}

test(
  "AC-1: 1,000 seeded random queries give the same ids in TypeScript and Rust",
  () => {
    const harness = ["bun", HARNESS, "filter", "--count", QUERIES, "--seed", SEED];
    const run = output([...harness, "--root", ROOT]);
    const line = run.text.match(/^PARITY filter \d+\/\d+$/m)?.[0] ?? "no PARITY line";
    const detail = run.text.replace(line, "").trim();
    expect(line, detail).toBe("PARITY filter 1000/1000");
  },
  SLOW,
);

test(
  "AC-2: cargo test passes",
  () => {
    const manifest = pathIn("crates/ilinear-engine/Cargo.toml");
    const run = output(["cargo", "test", "--quiet", "--manifest-path", manifest]);
    expect(run.code, `cargo test failed:\n${run.text}`).toBe(0);
  },
  SLOW,
);
