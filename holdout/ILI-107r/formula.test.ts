// ILI-107r: the ratchet on ILI-107. The capstone review found that a title starting with = runs
// as a formula when the CSV opens in a spreadsheet. This test keeps that from coming back.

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

async function exportCsv(app: App, who: string) {
  const result = await call(app, who, "GET", "/api/issues/export.csv");
  const where = `GET /api/issues/export.csv is missing (status ${result.status})`;
  expect(result.status, where).toBe(200);
  return String(result.body);
}

test("AC-1: a title that starts like a formula is exported as text", async () => {
  const { app } = await freshApp();
  for (const title of ["=1+1", "+1+1", "-1+1", "@SUM(A1)"]) {
    const created = await call(app, "bob", "POST", "/api/issues", { title });
    expect(created.status).toBe(201);
    const csv = await exportCsv(app, "alice");
    expect(csv, `the title ${title} can run as a formula`).toContain(
      `${created.body.key},'${title},`,
    );
  }
});

test("AC-2: a plain title is not changed", async () => {
  const { app } = await freshApp();
  const csv = await exportCsv(app, "alice");
  expect(csv, "a plain title was changed").toContain(
    "ACME-1,Login fails on Safari after password reset,backlog,",
  );
});
