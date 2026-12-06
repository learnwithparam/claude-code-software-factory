// ILI-126: admins add custom fields; issues take typed values for them.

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

const FIELDS = [
  { name: "Customer", type: "text" },
  { name: "Seats", type: "number" },
  { name: "Severity", type: "select", options: ["S1", "S2"] },
];

async function withFields() {
  const made = await freshApp();
  for (const field of FIELDS) {
    const result = await call(made.app, "alice", "POST", "/api/fields", field);
    expect(result.status, `POST /api/fields is missing (status ${result.status})`).toBe(201);
  }
  return made;
}

test("AC-1: an admin can add a field to a workspace", async () => {
  const { app } = await withFields();
  const listed = await call(app, "bob", "GET", "/api/fields");
  const names = (listed.body as unknown as { name: string }[]).map((field) => field.name);
  expect(names, "the new fields are not listed").toEqual(["Customer", "Seats", "Severity"]);
  const other = await call(app, "carol", "GET", "/api/fields");
  expect(other.body, "another workspace sees Acme's fields").toEqual([]);
});

test("AC-3: members who are not admins cannot add fields", async () => {
  const { app } = await withFields();
  const byMember = await call(app, "bob", "POST", "/api/fields", FIELDS[0]);
  expect(byMember.status, `a member added a field (status ${byMember.status})`).toBe(403);
  const byGuest = await call(app, "gina", "POST", "/api/fields", FIELDS[0]);
  expect(byGuest.status, `a guest added a field (status ${byGuest.status})`).toBe(403);
});

test("AC-2: issues accept values for those fields, checked by type", async () => {
  const { app } = await withFields();
  const fields = { Customer: "Initech", Seats: 12, Severity: "S2" };
  const saved = await call(app, "bob", "PATCH", "/api/issues/ACME-1", { version: 1, fields });
  expect(saved.status, `saving custom field values failed (status ${saved.status})`).toBe(200);
  const issue = await call(app, "bob", "GET", "/api/issues/ACME-1");
  expect(issue.body.fields, "the custom field values were not kept").toEqual(fields);
  const wrong = [{ Seats: "many" }, { Severity: "S9" }, { Customer: 7 }, { Nope: "x" }];
  for (const value of wrong) {
    const body = { version: 2, fields: value };
    const result = await call(app, "bob", "PATCH", "/api/issues/ACME-1", body);
    const where = `a bad value ${JSON.stringify(value)} got ${result.status}; want 400`;
    expect(result.status, where).toBe(400);
  }
});
