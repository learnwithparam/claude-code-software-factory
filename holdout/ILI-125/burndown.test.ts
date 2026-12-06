// ILI-125 (api part): points left per day for a cycle.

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

type Point = { date: string; left: number };
type Issue = { cycleId: string | null; state: string; estimate: number | null };

const DAY_MS = 24 * 60 * 60 * 1000;

async function burndown(app: App, who: string, cycleId: string) {
  return call(app, who, "GET", `/api/cycles/${cycleId}/burndown`);
}

test("AC-1: one point per day from start to end", async () => {
  const { app } = await freshApp();
  const result = await burndown(app, "alice", "cycle-acme-1");
  const where = `GET /api/cycles/:id/burndown is missing (status ${result.status})`;
  expect(result.status, where).toBe(200);
  const points = result.body.points as Point[];
  expect(points.length, "the seeded 14-day cycle needs 15 daily points").toBe(15);
  points.forEach((point, index) => {
    const wanted = new Date(Date.parse(`${points[0].date}T00:00:00Z`) + index * DAY_MS);
    const date = wanted.toISOString().slice(0, 10);
    expect(point.date, `point ${index} is not the next day`).toBe(date);
  });
});

test("AC-2: points left never go below zero and end at the open estimate", async () => {
  const { app } = await freshApp();
  const done = await call(app, "alice", "PATCH", "/api/issues/ACME-2", {
    version: 1,
    state: "done",
  });
  expect(done.status).toBe(200);
  const result = await burndown(app, "alice", "cycle-acme-1");
  const where = `GET /api/cycles/:id/burndown is missing (status ${result.status})`;
  expect(result.status, where).toBe(200);
  const points = result.body.points as Point[];
  const negative = points.filter((point) => point.left < 0);
  expect(negative, "points left went below zero").toEqual([]);
  const issues = (await call(app, "alice", "GET", "/api/issues")).body as unknown as Issue[];
  const open = issues.filter(
    (issue) => issue.cycleId === "cycle-acme-1" && !["done", "canceled"].includes(issue.state),
  );
  const openPoints = open.reduce((sum, issue) => sum + (issue.estimate ?? 0), 0);
  const last = points.at(-1)?.left;
  expect(last, "the last day does not show the open points").toBe(openPoints);
});

test("a cycle from another workspace is not found", async () => {
  const { app } = await freshApp();
  const result = await burndown(app, "carol", "cycle-acme-1");
  expect(result.status, "Globex can read Acme's burndown").toBe(404);
});
