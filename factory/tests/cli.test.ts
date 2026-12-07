// The factory command line, run as a learner runs it. No model runs.
import { expect, test } from "bun:test";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "../../scripts/structure";

test("a replay deletes its scratch copy, even when it stops early", () => {
  // ILI-105 has no recording, so the replay makes its copy, then stops at triage.
  const scratch = mkdtempSync(join(tmpdir(), "factory-cli-"));
  const replay = Bun.spawnSync(["bun", "bin/factory", "run", "ILI-105", "--replay"], {
    cwd: ROOT,
    env: { ...process.env, TMPDIR: scratch },
  });
  const left = readdirSync(scratch);
  rmSync(scratch, { recursive: true, force: true });
  expect(replay.stdout.toString()).toContain("no recording ILI-105/triage.jsonl");
  expect(left).toEqual([]);
});
