// Two sync-workers share one outbox. Each event must reach its webhook exactly once (ILI-102).
import type { Database } from "bun:sqlite";
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { OutboxRow } from "@ilinear/schema";
import { openDb, seed } from "../../api/src/db";
import { enqueueEvent } from "../../api/src/outbox";
import { drainOnce } from "../src/worker";

const NOW = new Date("2026-12-06T12:00:00.000Z");
const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

// One database file, opened twice, like two worker processes would.
function twoConnectionsWithEvents(count: number): [Database, Database] {
  const folder = mkdtempSync(join(tmpdir(), "ilinear-two-workers-"));
  folders.push(folder);
  const path = join(folder, "ilinear.sqlite");
  const first = openDb(path);
  seed(first, NOW);
  for (let index = 0; index < count; index += 1) {
    const event = { type: "issue.updated" as const, workspaceId: "ws-acme", data: { index } };
    enqueueEvent(first, event, NOW);
  }
  return [first, openDb(path)];
}

describe("two workers on one outbox", () => {
  test("two workers draining one outbox deliver each event exactly once", async () => {
    const [first, second] = twoConnectionsWithEvents(3);
    const delivered: string[] = [];
    const deliver = async (row: OutboxRow) => {
      await null;
      delivered.push(row.id);
    };
    const results = await Promise.all([
      drainOnce(first, deliver, NOW),
      drainOnce(second, deliver, NOW),
    ]);
    expect(results[0].sent + results[1].sent).toBe(3);
    expect(delivered.length).toBe(3);
    expect(new Set(delivered).size).toBe(3);
    const statuses = first.query("SELECT DISTINCT status FROM outbox").all();
    expect(statuses).toEqual([{ status: "sent" }]);
  });

  test("a failed delivery with two workers is tried again later, not dropped", async () => {
    const [first, second] = twoConnectionsWithEvents(1);
    const failing = async () => {
      await null;
      throw new Error("webhook answered 503");
    };
    const results = await Promise.all([
      drainOnce(first, failing, NOW),
      drainOnce(second, failing, NOW),
    ]);
    expect(results[0].failed + results[1].failed).toBe(1);
    const row = first.query("SELECT status, attempts FROM outbox").get();
    expect(row).toEqual({ status: "pending", attempts: 1 });
    const later = new Date("2026-12-06T12:00:03.000Z");
    const delivered: string[] = [];
    const working = async (outboxRow: OutboxRow) => {
      delivered.push(outboxRow.id);
    };
    await Promise.all([drainOnce(first, working, later), drainOnce(second, working, later)]);
    expect(delivered.length).toBe(1);
  });
});
