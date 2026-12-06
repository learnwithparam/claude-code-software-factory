// ILI-107: export the filtered issue list as CSV.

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

const HEADER = "key,title,state,priority,assignee,estimate";

async function exportCsv(app: App, who: string, filter?: object) {
  const query = filter ? `?filter=${encodeURIComponent(JSON.stringify(filter))}` : "";
  const result = await call(app, who, "GET", `/api/issues/export.csv${query}`);
  const where = `GET /api/issues/export.csv is missing (status ${result.status})`;
  expect(result.status, where).toBe(200);
  const type = result.headers.get("content-type") ?? "";
  expect(type, "the export is not sent as text/csv").toContain("text/csv");
  return String(result.body);
}

function keysIn(csv: string): string[] {
  return [...csv.matchAll(/^([A-Z]+-\d+),/gm)].map((match) => match[1]);
}

test("AC-1: the CSV has the header row", async () => {
  const { app } = await freshApp();
  const csv = await exportCsv(app, "alice");
  expect(csv.split(/\r?\n/)[0], "the CSV header row is wrong").toBe(HEADER);
  expect(csv, "ACME-1 is missing or its assignee is not a name").toContain(
    "ACME-1,Login fails on Safari after password reset,backlog,none,Alice Park,1",
  );
});

test("AC-2: only issues that match the filter are in the file", async () => {
  const { app } = await freshApp();
  const filter = { field: "state", op: "eq", value: "done" };
  const query = encodeURIComponent(JSON.stringify(filter));
  const listed = await call(app, "alice", "GET", `/api/issues?filter=${query}`);
  const wanted = (listed.body as unknown as { key: string }[]).map((issue) => issue.key);
  expect(keysIn(await exportCsv(app, "alice", filter)), "the CSV ignores the filter").toEqual(
    wanted,
  );
});

test("AC-3: commas, quotes and new lines inside a title are escaped", async () => {
  const { app } = await freshApp();
  const title = 'Say "hi", then\nleave';
  const created = await call(app, "bob", "POST", "/api/issues", { title });
  expect(created.status).toBe(201);
  const csv = await exportCsv(app, "alice");
  expect(csv, "a title with a comma, quote or new line is not escaped").toContain(
    `${created.body.key},"Say ""hi"", then\nleave",backlog,none,,`,
  );
});

test("AC-4: issues from another workspace never appear", async () => {
  const { app } = await freshApp();
  const carolKeys = keysIn(await exportCsv(app, "carol"));
  const leaked = carolKeys.filter((key) => !key.startsWith("GLOBEX-"));
  expect(leaked, `Globex's export holds ${leaked.join(", ")}`).toEqual([]);
  expect(carolKeys.length).toBe(8);
});
