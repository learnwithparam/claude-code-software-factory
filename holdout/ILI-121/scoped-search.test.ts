// ILI-121: search must only look in the workspace that asked.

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

type Found = { key: string; workspaceId: string }[];

test("AC-1: search only returns issues from the caller's workspace", async () => {
  const { app } = await freshApp();
  const result = await call(app, "alice", "GET", "/api/search?q=Invoice");
  expect(result.status).toBe(200);
  const outside = (result.body as unknown as Found).filter(
    (issue) => issue.workspaceId !== "ws-acme",
  );
  const keys = outside.map((issue) => issue.key).join(", ");
  expect(outside.length, `search returned ${keys} from another workspace`).toBe(0);
});

test("search still finds the caller's own issues", async () => {
  const { app } = await freshApp();
  const result = await call(app, "carol", "GET", "/api/search?q=Invoice");
  const keys = (result.body as unknown as Found).map((issue) => issue.key);
  expect(keys, "search no longer finds the caller's own issue").toEqual(["GLOBEX-1"]);
});
