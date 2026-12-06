// ILI-116 (api part): free workspaces hold 250 issues and make 60 calls a minute.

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

// Fills Acme straight in the database up to the given number of issues.
function fillAcme(db: Database, total: number) {
  const insert = db.query(
    `INSERT INTO issues (id, workspace_id, number, key, title, state, priority, labels,
      version, created_at, updated_at)
     VALUES (?, 'ws-acme', ?, ?, 'Filler', 'backlog', 'none', '[]', 1, ?, ?)`,
  );
  for (let number = 25; number <= total; number += 1) {
    insert.run(`filler-${number}`, number, `ACME-${number}`, NOW.toISOString(), NOW.toISOString());
  }
}

test("AC-1: creating issue 251 in a free workspace returns 402", async () => {
  const { app, db } = await freshApp();
  fillAcme(db, 249);
  const last = await call(app, "bob", "POST", "/api/issues", { title: "Issue 250" });
  expect(last.status, `issue 250 was refused (status ${last.status})`).toBe(201);
  const over = await call(app, "bob", "POST", "/api/issues", { title: "Issue 251" });
  expect(over.status, `issue 251 got status ${over.status}; want 402`).toBe(402);
  expect(typeof over.body.error, "a 402 needs an error message").toBe("string");
});

test("AC-2: the 61st call in a minute returns 429 with Retry-After", async () => {
  let clock = new Date("2026-12-06T12:00:00.000Z");
  const { app } = await freshApp({ now: () => clock });
  for (let count = 1; count <= 60; count += 1) {
    const result = await call(app, "alice", "GET", "/api/me");
    expect(result.status, `call ${count} of 60 was refused`).toBe(200);
  }
  const over = await call(app, "bob", "GET", "/api/me");
  expect(over.status, `the 61st call in a minute got ${over.status}; want 429`).toBe(429);
  const wait = Number(over.headers.get("retry-after"));
  expect(wait, "429 has no Retry-After in seconds").toBeGreaterThan(0);
  expect(wait, "Retry-After is more than a minute").toBeLessThanOrEqual(60);
  const other = await call(app, "carol", "GET", "/api/me");
  expect(other.status, "Acme's calls used up Globex's limit").toBe(200);
  clock = new Date("2026-12-06T12:01:01.000Z");
  const later = await call(app, "alice", "GET", "/api/me");
  expect(later.status, "calls are still refused a minute later").toBe(200);
});

test("AC-3: GET /api/usage returns issues used and calls this minute", async () => {
  const { app } = await freshApp();
  await call(app, "alice", "GET", "/api/me");
  await call(app, "bob", "GET", "/api/issues");
  await call(app, "bob", "GET", "/api/issues");
  const usage = await call(app, "alice", "GET", "/api/usage");
  expect(usage.status, `GET /api/usage is missing (status ${usage.status})`).toBe(200);
  expect(usage.body.issuesUsed, "issuesUsed is not Acme's issue count").toBe(24);
  const calls = Number(usage.body.callsThisMinute);
  expect([3, 4], `callsThisMinute is ${calls}; want 3 (or 4 with this call)`).toContain(calls);
});
