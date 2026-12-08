// Shared by every holdout. A holdout tests the tree at ILINEAR_ROOT, so the same test can grade
// this repo, a checkpoint tag, or a copy with a reference fix applied.
import { join } from "node:path";

export const ROOT = process.env.ILINEAR_ROOT ?? join(import.meta.dir, "..");

// Import a module from the tree under test, for example load("services/api/src/app.ts").
export function load<T = Record<string, unknown>>(path: string): Promise<T> {
  return import(join(ROOT, path));
}

export const pathIn = (path: string) => join(ROOT, path);

type Database = import("bun:sqlite").Database;
type App = { request: (path: string, init?: RequestInit) => Response | Promise<Response> };
type DbModule = { openDb: (path?: string) => Database; seed: (db: Database, now?: Date) => void };
type AppModule = { createApp: (db: Database, options?: object) => App };

// A fresh seeded api over an in-memory database, from the tree under test.
export async function freshApi(now: Date) {
  const { openDb, seed } = await load<DbModule>("services/api/src/db.ts");
  const { createApp } = await load<AppModule>("services/api/src/app.ts");
  const db = openDb();
  seed(db, now);
  return { db, app: createApp(db, { log: () => {}, now: () => now }) };
}

// Calls the api as one of the demo people (alice, bob, gina, carol). "" sends no token.
export async function callApi(app: App, who: string, method: string, path: string, body?: unknown) {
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
  return { status: response.status, body: json as Record<string, never> };
}
