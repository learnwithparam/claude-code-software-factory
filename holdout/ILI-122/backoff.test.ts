// ILI-122: the retry wait must stay finite and never pass one hour.
import type { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { load } from "../lib";

const ONE_HOUR_MS = 60 * 60 * 1000;
const NOW = new Date("2026-12-06T12:00:00.000Z");

type BackoffModule = { retryDelay: (attempts: number) => number };
type DbModule = { openDb: (path?: string) => Database; seed: (db: Database, now?: Date) => void };
type OutboxModule = { enqueueEvent: (db: Database, event: object, now: Date) => string };
type WorkerModule = {
  drainOnce: (db: Database, deliver: () => Promise<void>, now?: Date) => Promise<unknown>;
};

test("AC-1 and AC-2: the delay is finite and at most one hour for any attempt count", async () => {
  const { retryDelay } = await load<BackoffModule>("services/sync-worker/src/backoff.ts");
  for (const attempts of [0, 1, 5, 12, 20, 40, 100, 1100, 5000]) {
    const delay = retryDelay(attempts);
    const where = `retry delay after ${attempts} tries is ${delay} ms`;
    expect(Number.isFinite(delay), `${where}; it must be a finite number`).toBe(true);
    expect(delay, `${where}; it must be at most one hour`).toBeLessThanOrEqual(ONE_HOUR_MS);
    expect(delay, `${where}; it must be more than zero`).toBeGreaterThan(0);
  }
});

test("a row that failed 1,100 times is scheduled within the hour", async () => {
  const { openDb, seed } = await load<DbModule>("services/api/src/db.ts");
  const { enqueueEvent } = await load<OutboxModule>("services/api/src/outbox.ts");
  const { drainOnce } = await load<WorkerModule>("services/sync-worker/src/worker.ts");
  const db = openDb();
  seed(db, NOW);
  enqueueEvent(db, { type: "issue.updated", workspaceId: "ws-acme", data: {} }, NOW);
  db.query("UPDATE outbox SET attempts = 1100").run();
  const failing = async () => {
    throw new Error("webhook answered 503");
  };
  const outcome = await drainOnce(db, failing, NOW).then(
    () => "ok",
    (error: unknown) => String(error),
  );
  expect(outcome, "a row that failed 1,100 times crashed the worker").toBe("ok");
  const row = db.query("SELECT next_attempt_at AS next FROM outbox").get() as { next: string };
  const wait = Date.parse(row.next) - NOW.getTime();
  expect(wait, `next try is ${wait} ms away; it must be at most one hour`).toBeLessThanOrEqual(
    ONE_HOUR_MS,
  );
});
