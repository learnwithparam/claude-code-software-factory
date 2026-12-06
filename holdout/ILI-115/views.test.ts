// ILI-115 (api part): members save a filter as a named view.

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

type View = { id: string; name: string; filter: unknown };

const DONE = { field: "state", op: "eq", value: "done" };

test("AC-1: POST /api/views saves a named filter for the member", async () => {
  const { app } = await freshApp();
  const saved = await call(app, "bob", "POST", "/api/views", { name: "Done", filter: DONE });
  expect(saved.status, `POST /api/views is missing (status ${saved.status})`).toBe(201);
  expect(saved.body, "the saved view lost its name or filter").toMatchObject({
    name: "Done",
    filter: DONE,
  });
  const listed = await call(app, "bob", "GET", "/api/views");
  expect(listed.status, `GET /api/views is missing (status ${listed.status})`).toBe(200);
  const names = (listed.body as unknown as View[]).map((view) => view.name);
  expect(names, "the saved view is not listed").toEqual(["Done"]);
});

test("a view belongs to the member who saved it", async () => {
  const { app } = await freshApp();
  const saved = await call(app, "bob", "POST", "/api/views", { name: "Mine", filter: DONE });
  expect(saved.status, `POST /api/views is missing (status ${saved.status})`).toBe(201);
  const alice = await call(app, "alice", "GET", "/api/views");
  expect(alice.body, "alice sees bob's saved view").toEqual([]);
  const carol = await call(app, "carol", "GET", "/api/views");
  expect(carol.body, "another workspace sees bob's saved view").toEqual([]);
});

test("a view with a broken filter or no name is refused", async () => {
  const { app } = await freshApp();
  const good = await call(app, "bob", "POST", "/api/views", { name: "Good", filter: DONE });
  expect(good.status, `POST /api/views is missing (status ${good.status})`).toBe(201);
  const broken = { field: "state", op: "like", value: "done" };
  const bad = await call(app, "bob", "POST", "/api/views", { name: "Bad", filter: broken });
  expect(bad.status, `a broken filter was saved (status ${bad.status}, want 400)`).toBe(400);
  const nameless = await call(app, "bob", "POST", "/api/views", { name: "", filter: DONE });
  expect(nameless.status, `a view with no name was saved (status ${nameless.status})`).toBe(400);
});
