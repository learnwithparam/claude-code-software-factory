// The worker sends each due row once and tries a failed row again later.
import { describe, expect, test } from "bun:test";
import type { OutboxRow } from "@ilinear/schema";
import { openDb, seed } from "../../api/src/db";
import { enqueueEvent } from "../../api/src/outbox";
import { canonicalize, sign } from "../../api/src/webhooks/canonical";
import { httpDeliver } from "../src/deliver";
import { drainOnce } from "../src/worker";

const NOW = new Date("2026-12-06T12:00:00.000Z");

function outboxWithOneEvent() {
  const db = openDb();
  seed(db, NOW);
  const event = { type: "issue.updated" as const, workspaceId: "ws-acme", data: { key: "ACME-1" } };
  enqueueEvent(db, event, NOW);
  return db;
}

describe("drainOnce", () => {
  test("one worker delivers a row once", async () => {
    const db = outboxWithOneEvent();
    const delivered: string[] = [];
    const deliver = async (row: OutboxRow) => {
      delivered.push(row.eventId);
    };
    expect(await drainOnce(db, deliver, NOW)).toEqual({ sent: 1, failed: 0 });
    expect(await drainOnce(db, deliver, NOW)).toEqual({ sent: 0, failed: 0 });
    expect(delivered.length).toBe(1);
  });

  test("a failure is tried again later", async () => {
    const db = outboxWithOneEvent();
    const failing = async () => {
      throw new Error("webhook answered 503");
    };
    expect(await drainOnce(db, failing, NOW)).toEqual({ sent: 0, failed: 1 });
    const row = db.query("SELECT status, attempts, next_attempt_at, last_error FROM outbox").get();
    expect(row).toEqual({
      status: "pending",
      attempts: 1,
      next_attempt_at: "2026-12-06T12:00:02.000Z",
      last_error: "webhook answered 503",
    });
    const later = new Date("2026-12-06T12:00:03.000Z");
    const working = async () => {};
    expect(await drainOnce(db, working, later)).toEqual({ sent: 1, failed: 0 });
  });
});

describe("httpDeliver", () => {
  test("posts the canonical body with a signature the receiver can check", async () => {
    const db = outboxWithOneEvent();
    const received: { body: string; signature: string | null }[] = [];
    const receiver = Bun.serve({
      port: 0,
      async fetch(request) {
        received.push({
          body: await request.text(),
          signature: request.headers.get("x-ilinear-signature"),
        });
        return new Response("ok");
      },
    });
    try {
      const url = `http://127.0.0.1:${receiver.port}/hooks/acme`;
      db.query("UPDATE webhooks SET url = ? WHERE id = 'hook-acme'").run(url);
      expect(await drainOnce(db, httpDeliver(db), NOW)).toEqual({ sent: 1, failed: 0 });
    } finally {
      receiver.stop(true);
    }
    expect(received.length).toBe(1);
    const payload = JSON.parse(received[0].body);
    expect(received[0].body).toBe(canonicalize(payload));
    expect(received[0].signature).toBe(sign(payload, "whsk_demo_acme_7f3a9c2e1b"));
  });
});
