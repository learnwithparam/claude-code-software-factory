// ILI-105: a notification inbox for each member.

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

type Note = { id: string; issueId: string; kind: string; readAt: string | null; createdAt: string };

async function inboxOf(app: App, who: string): Promise<Note[]> {
  const result = await call(app, who, "GET", "/api/inbox");
  expect(result.status, `GET /api/inbox for ${who} is missing (status ${result.status})`).toBe(200);
  return result.body as unknown as Note[];
}

async function assign(app: App, key: string, assigneeId: string) {
  const issue = await call(app, "alice", "GET", `/api/issues/${key}`);
  const version = issue.body.version;
  const saved = await call(app, "alice", "PATCH", `/api/issues/${key}`, { version, assigneeId });
  expect(saved.status, `assigning ${key} failed`).toBe(200);
  return issue.body.id as string;
}

test("AC-3: assigning an issue creates an assigned notification for the assignee", async () => {
  const { app } = await freshApp();
  const issueId = await assign(app, "ACME-1", "bob");
  const inbox = await inboxOf(app, "bob");
  const found = inbox.filter((note) => note.issueId === issueId && note.kind === "assigned");
  expect(found.length, "assigning ACME-1 to bob made no assigned notification").toBe(1);
  expect(found[0].readAt, "a new notification starts unread").toBeNull();
});

test("AC-1: the inbox lists the member's notifications, newest first", async () => {
  let clock = new Date("2026-12-06T09:00:00.000Z");
  const { app } = await freshApp({ now: () => clock });
  const older = await assign(app, "ACME-1", "bob");
  clock = new Date("2026-12-06T10:00:00.000Z");
  const newer = await assign(app, "ACME-4", "bob");
  const order = (await inboxOf(app, "bob")).map((note) => note.issueId);
  expect(order.indexOf(newer), "the inbox is not newest first").toBeLessThan(order.indexOf(older));
});

test("AC-2: POST /api/inbox/:id/read sets readAt", async () => {
  const { app } = await freshApp();
  await assign(app, "ACME-1", "bob");
  const [note] = await inboxOf(app, "bob");
  const marked = await call(app, "bob", "POST", `/api/inbox/${note.id}/read`);
  expect(marked.status, `POST /api/inbox/:id/read is missing (status ${marked.status})`).toBe(200);
  const after = (await inboxOf(app, "bob")).find((item) => item.id === note.id);
  expect(after?.readAt, "marking a notification read did not set readAt").toBeString();
});

test("AC-4: a member never sees another member's notifications", async () => {
  const { app } = await freshApp();
  await assign(app, "ACME-1", "bob");
  const [note] = await inboxOf(app, "bob");
  const aliceSees = (await inboxOf(app, "alice")).map((item) => item.id);
  expect(aliceSees, "alice sees bob's notification").not.toContain(note.id);
  expect(await inboxOf(app, "carol"), "carol sees notifications from Acme").toEqual([]);
  const stolen = await call(app, "alice", "POST", `/api/inbox/${note.id}/read`);
  expect(stolen.status, "alice could mark bob's notification read").toBe(404);
});
