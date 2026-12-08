// The risk tiers on this repo's own files: a real migration is high risk.
import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../../scripts/structure";

const MIGRATION = "services/api/src/migrations/001_issues_by_state.sql";

test("a real migration file is rated high", () => {
  expect(existsSync(join(ROOT, MIGRATION))).toBe(true);
  const ran = Bun.spawnSync(["bun", "run", "risk", MIGRATION], { cwd: ROOT, stdout: "pipe" });
  const lines = ran.stdout.toString().trim().split("\n");
  const tier = lines.at(-1);
  expect(tier).toBe("high");
});

test("the api runs every migration when it opens the database", async () => {
  const { openDb } = await import("../../services/api/src/db");
  const db = openDb();
  const index = db.query("SELECT name FROM sqlite_master WHERE name = 'issues_by_state'").get();
  expect(index).toEqual({ name: "issues_by_state" });
});
