// The judge is advice. Tests read saved output only; nothing here calls claude.
import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { judgeArguments, readVerdict } from "../judge";

describe("judge", () => {
  test("reads the structured verdict from saved output", () => {
    const saved = JSON.stringify({
      type: "result",
      structured_output: { score: 7, reasons: ["The empty state is missing."] },
    });
    expect(readVerdict(saved)).toEqual({
      ok: true,
      verdict: { score: 7, reasons: ["The empty state is missing."] },
    });
  });

  test("broken output is named plainly", () => {
    expect(readVerdict("not json")).toEqual({
      ok: false,
      why: "the saved judge output is not JSON",
    });
    expect(readVerdict('{"structured_output":{"score":3}}')).toEqual({
      ok: false,
      why: "the saved judge output has no score and reasons",
    });
  });

  test("asks a small model for JSON that fits the schema", () => {
    const argv = judgeArguments("spec", "page");
    expect(argv.slice(0, 4)).toEqual(["claude", "-p", "--model", "haiku"]);
    expect(argv).toContain("--json-schema");
  });

  test("--replay prints the score as advice", () => {
    const folder = mkdtempSync(join(tmpdir(), "factory-judge-"));
    const file = join(folder, "judge.json");
    writeFileSync(file, JSON.stringify({ structured_output: { score: 8, reasons: ["Clear."] } }));
    const script = join(import.meta.dir, "..", "judge.ts");
    const ran = Bun.spawnSync(["bun", script, "--replay", file]);
    rmSync(folder, { recursive: true, force: true });
    expect(ran.stdout.toString()).toBe("judge (advice only, never a gate): 8/10\n  - Clear.\n");
    expect(ran.exitCode).toBe(0);
  });
});
