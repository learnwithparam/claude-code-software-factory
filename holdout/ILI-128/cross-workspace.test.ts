// ILI-128: an issue may only point at people and cycles in its own workspace.

import type { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { load } from "../lib";

type App = { request: (path: string, init?: RequestInit) => Response | Promise<Response> };
type DbModule = { openDb: (path?: string) => Database; seed: (db: Database, now?: Date) => void };
type AppModule = { createApp: (db: Database, options?: object) => App };

const NOW = new Date("2026-12-07T12:00:00.000Z");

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

const FOREIGN = [{ assigneeId: "carol" }, { cycleId: "cycle-globex-1" }];

test("AC-1: creating an issue with another workspace's person or cycle is 404", async () => {
  const { app } = await freshApp();
  const before = await call(app, "bob", "GET", "/api/issues");
  for (const link of FOREIGN) {
    const body = { title: "Linked across workspaces", ...link };
    const result = await call(app, "bob", "POST", "/api/issues", body);
    expect(result.status, `${JSON.stringify(link)} got ${result.status}; want 404`).toBe(404);
  }
  const after = await call(app, "bob", "GET", "/api/issues");
  const count = (list: unknown) => (list as unknown[]).length;
  expect(count(after.body), "a refused issue was saved").toBe(count(before.body));
});

test("AC-2: pointing an issue at another workspace's person or cycle is 404", async () => {
  const { app } = await freshApp();
  const before = await call(app, "bob", "GET", "/api/issues/ACME-1");
  for (const link of FOREIGN) {
    const body = { version: before.body.version, ...link };
    const result = await call(app, "bob", "PATCH", "/api/issues/ACME-1", body);
    expect(result.status, `${JSON.stringify(link)} got ${result.status}; want 404`).toBe(404);
  }
  const after = await call(app, "bob", "GET", "/api/issues/ACME-1");
  expect(after.body, "the issue changed").toEqual(before.body);
});

test("AC-3: ids from the same workspace still work, and null clears them", async () => {
  const { app } = await freshApp();
  const made = await call(app, "bob", "POST", "/api/issues", {
    title: "Linked inside Acme",
    assigneeId: "bob",
    cycleId: "cycle-acme-1",
  });
  expect(made.status, `a same-workspace link got ${made.status}; want 201`).toBe(201);
  const key = made.body.key as string;
  const cleared = await call(app, "bob", "PATCH", `/api/issues/${key}`, {
    version: made.body.version,
    assigneeId: null,
    cycleId: null,
  });
  expect(cleared.status, `clearing the links got ${cleared.status}; want 200`).toBe(200);
  expect([cleared.body.assigneeId, cleared.body.cycleId]).toEqual([null, null]);
});
