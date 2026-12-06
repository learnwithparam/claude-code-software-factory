// ILI-112: a save based on an old copy of an issue must not overwrite a newer one.

import type { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { load } from "../lib";

type App = { request: (path: string, init?: RequestInit) => Response | Promise<Response> };
type DbModule = { openDb: (path?: string) => Database; seed: (db: Database, now?: Date) => void };
type AppModule = { createApp: (db: Database, options?: object) => App };

const NOW = new Date("2026-12-06T12:00:00.000Z");

// A fresh seeded api over an in-memory database.
async function freshApp(options: object = {}) {
  const { openDb, seed } = await load<DbModule>("services/api/src/db.ts");
  const { createApp } = await load<AppModule>("services/api/src/app.ts");
  const db = openDb();
  seed(db, NOW);
  return { db, app: createApp(db, { log: () => {}, now: () => NOW, ...options }) };
}

// Calls the api as one of the demo people (alice, bob, gina, carol).
async function call(app: App, who: string, method: string, path: string, body?: unknown) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (who) headers.authorization = `Bearer demo-${who}`;
  const payload = body === undefined ? undefined : JSON.stringify(body);
  const response = await app.request(path, { method, headers, body: payload });
  const text = await response.text();
  let json: unknown = text;
  try {
    json = JSON.parse(text);
  } catch {
    // Not JSON: keep the text.
  }
  return {
    status: response.status,
    headers: response.headers,
    body: json as Record<string, never>,
  };
}

test("AC-1 and AC-2: a stale version gets 409 and the newer change is kept", async () => {
  const { app } = await freshApp();
  const bobSave = await call(app, "bob", "PATCH", "/api/issues/ACME-3", {
    version: 1,
    priority: "urgent",
  });
  expect(bobSave.status, "a save with the current version failed").toBe(200);
  const aliceSave = await call(app, "alice", "PATCH", "/api/issues/ACME-3", {
    version: 1,
    priority: "low",
  });
  expect(aliceSave.status, "a save based on version 1 overwrote version 2 (want 409)").toBe(409);
  expect(typeof aliceSave.body.error, "a 409 needs an error message").toBe("string");
  const after = await call(app, "alice", "GET", "/api/issues/ACME-3");
  expect(after.body.priority, "the newer change was lost").toBe("urgent");
  expect(after.body.version, "a refused save still moved the version").toBe(2);
});

test("AC-3: a save with the current version still works", async () => {
  const { app } = await freshApp();
  const first = await call(app, "bob", "PATCH", "/api/issues/ACME-4", {
    version: 1,
    state: "todo",
  });
  const second = await call(app, "alice", "PATCH", "/api/issues/ACME-4", {
    version: first.body.version,
    state: "done",
  });
  expect(second.status, "a save with the current version failed").toBe(200);
  expect(second.body.state).toBe("done");
  expect(second.body.version).toBe(3);
});
