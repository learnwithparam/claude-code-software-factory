// ILI-111: the debug request log must never hold a token or cookie value.

import type { Database } from "bun:sqlite";
import { afterEach, expect, test } from "bun:test";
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

const before = process.env.DEBUG;

afterEach(() => {
  if (before === undefined) delete process.env.DEBUG;
  else process.env.DEBUG = before;
});

async function debugLines() {
  process.env.DEBUG = "1";
  const lines: string[] = [];
  const { app } = await freshApp({ log: (line: string) => lines.push(line) });
  const cookieValue = ["sess", "ion", "9f2c", "71ab"].join("");
  await app.request("/api/issues", {
    headers: {
      authorization: "Bearer demo-alice",
      cookie: `ilinear_session=${cookieValue}; theme=dark`,
      "x-request-id": "req-4242",
      "user-agent": "holdout-check",
    },
  });
  return { text: lines.join("\n"), cookieValue, count: lines.length };
}

test("AC-1: the debug log never holds a bearer token or cookie value", async () => {
  const { text, cookieValue, count } = await debugLines();
  expect(count, "DEBUG=1 wrote no request line at all").toBeGreaterThan(0);
  expect(text.includes("demo-alice"), "the debug log holds the bearer token").toBe(false);
  expect(text.includes(cookieValue), "the debug log holds the session cookie value").toBe(false);
});

test("AC-2: other headers are still logged", async () => {
  const { text } = await debugLines();
  expect(text.includes("req-4242"), "the x-request-id header is no longer logged").toBe(true);
  expect(text.includes("holdout-check"), "the user-agent header is no longer logged").toBe(true);
});
