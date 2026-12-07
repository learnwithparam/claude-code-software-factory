// The factory command line, run as a learner runs it. No model runs.
import { expect, test } from "bun:test";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "../../scripts/structure";
import { commitFile, makeRepo, removeRepo, TICKET } from "./fixture";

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
}, 60_000);

test("bin/factory seed makes a fresh demo database with its issues", () => {
  const folder = mkdtempSync(join(tmpdir(), "factory-seed-"));
  const path = join(folder, "demo.sqlite");
  const seeded = Bun.spawnSync(["bun", "bin/factory", "seed", "--db", path], { cwd: ROOT });
  rmSync(folder, { recursive: true, force: true });
  expect(seeded.stdout.toString()).toContain(`seeded ${path}: 32 issues`);
  expect(seeded.exitCode).toBe(0);
}, 60_000);

test("bin/factory verify runs the script for the ticket's change type", () => {
  const repo = makeRepo();
  commitFile(repo, "src/feature.txt", "ready\n");
  const verified = Bun.spawnSync(["bun", "bin/factory", "verify", TICKET, "--root", repo], {
    cwd: ROOT,
  });
  removeRepo(repo);
  expect(verified.stdout.toString()).toContain("SDLC_GATES status=GREEN type=feature");
  expect(verified.exitCode).toBe(0);
}, 60_000);

test("bin/factory triage on a ticket with no recording stops at triage", () => {
  const scratch = mkdtempSync(join(tmpdir(), "factory-triage-"));
  const triage = Bun.spawnSync(["bun", "bin/factory", "triage", "ILI-105", "--replay"], {
    cwd: ROOT,
    env: { ...process.env, TMPDIR: scratch },
  });
  rmSync(scratch, { recursive: true, force: true });
  expect(triage.stdout.toString()).toContain("no recording ILI-105/triage.jsonl");
}, 60_000);

test("bin/factory refuses an epic before any stage and says to split it", () => {
  const run = Bun.spawnSync(["bun", "bin/factory", "run", "ILI-106", "--offline"], { cwd: ROOT });
  const output = run.stdout.toString();
  expect(output).toContain(
    "stopped at triage: an epic is never built: split ILI-106 into features",
  );
}, 60_000);
