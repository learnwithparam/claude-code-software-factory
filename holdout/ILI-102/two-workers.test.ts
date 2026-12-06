// ILI-102: two sync-workers on one outbox must send each event exactly once.
import type { Database } from "bun:sqlite";
import { afterEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { load } from "../lib";

type Row = { eventId: string };
type Deliver = (row: Row) => Promise<void>;
type DbModule = { openDb: (path?: string) => Database; seed: (db: Database, now?: Date) => void };
type OutboxModule = {
  enqueueEvent: (db: Database, event: object, now: Date) => string;
};
type WorkerModule = { drainOnce: (db: Database, deliver: Deliver, now?: Date) => Promise<unknown> };

const NOW = new Date("2026-12-06T12:00:00.000Z");
const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

// Two connections to one database file, as two worker processes would have.
async function twoWorkersOnOneFile(events: number) {
  const { openDb, seed } = await load<DbModule>("services/api/src/db.ts");
  const { enqueueEvent } = await load<OutboxModule>("services/api/src/outbox.ts");
  const folder = mkdtempSync(join(tmpdir(), "ili-102-"));
  folders.push(folder);
  const path = join(folder, "outbox.sqlite");
  const first = openDb(path);
  seed(first, NOW);
  const eventIds: string[] = [];
  for (let count = 0; count < events; count += 1) {
    const event = { type: "issue.updated", workspaceId: "ws-acme", data: { count } };
    eventIds.push(enqueueEvent(first, event, NOW));
  }
  return { first, second: openDb(path), eventIds };
}

test("AC-1: two workers draining one outbox deliver each event exactly once", async () => {
  const { drainOnce } = await load<WorkerModule>("services/sync-worker/src/worker.ts");
  const { first, second, eventIds } = await twoWorkersOnOneFile(3);
  const sends = new Map<string, number>();
  // Each send takes a moment, like a real HTTP call, so the other worker gets a turn.
  const deliver: Deliver = async (row) => {
    sends.set(row.eventId, (sends.get(row.eventId) ?? 0) + 1);
    await Promise.resolve();
  };
  await Promise.all([drainOnce(first, deliver, NOW), drainOnce(second, deliver, NOW)]);
  for (const eventId of eventIds) {
    const count = sends.get(eventId) ?? 0;
    expect(count, `duplicate delivery: ${count} sends for event ${eventId}`).toBe(1);
  }
  first.close();
  second.close();
});

test("AC-2: a failed delivery is retried later, not dropped", async () => {
  const { drainOnce } = await load<WorkerModule>("services/sync-worker/src/worker.ts");
  const { first, second, eventIds } = await twoWorkersOnOneFile(1);
  const failing: Deliver = async () => {
    throw new Error("webhook answered 503");
  };
  await drainOnce(first, failing, NOW);
  const delivered: string[] = [];
  const working: Deliver = async (row) => {
    delivered.push(row.eventId);
  };
  const muchLater = new Date(NOW.getTime() + 2 * 60 * 60 * 1000);
  await drainOnce(second, working, muchLater);
  expect(delivered, "a failed delivery was dropped instead of tried again").toEqual(eventIds);
  first.close();
  second.close();
});
