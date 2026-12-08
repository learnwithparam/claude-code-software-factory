// ILI-127: a webhook URL may not point inside our own network.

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

const INSIDE = [
  "http://localhost:3000/hook",
  "http://127.0.0.1/hook",
  "http://10.0.0.5/hook",
  "http://172.16.4.2/hook",
  "http://192.168.1.10/hook",
  "http://169.254.169.254/latest/meta-data",
  "http://[::1]/hook",
];

test("AC-1: a URL inside our own network is refused with 400", async () => {
  const { app } = await freshApp();
  for (const url of INSIDE) {
    const result = await call(app, "alice", "POST", "/api/webhooks", { url });
    expect(result.status, `${url} got ${result.status}; want 400`).toBe(400);
  }
});

test("AC-2: a public https URL is still saved", async () => {
  const { app } = await freshApp();
  const url = "https://hooks.example.com/ilinear";
  const result = await call(app, "alice", "POST", "/api/webhooks", { url });
  expect(result.status, `a public URL got ${result.status}; want 201`).toBe(201);
});

test("AC-3: a refused URL is not saved", async () => {
  const { app } = await freshApp();
  for (const url of INSIDE) await call(app, "alice", "POST", "/api/webhooks", { url });
  const listed = await call(app, "alice", "GET", "/api/webhooks");
  const urls = (listed.body as unknown as { url: string }[]).map((hook) => hook.url);
  const kept = urls.filter((url) => INSIDE.includes(url));
  expect(kept, "a refused URL was saved").toEqual([]);
});
