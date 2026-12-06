// ILI-106: roles, an audit log of role changes, and API token rotation.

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

type AuditEntry = { actorId: string; memberId: string; from: string; to: string; at: string };

test("AC-1: guests cannot change issues", async () => {
  const { app } = await freshApp();
  const patch = await call(app, "gina", "PATCH", "/api/issues/ACME-2", {
    version: 1,
    state: "done",
  });
  expect(patch.status, `a guest changed an issue (status ${patch.status}, want 403)`).toBe(403);
  const created = await call(app, "gina", "POST", "/api/issues", { title: "From a guest" });
  expect(created.status, `a guest created an issue (status ${created.status}, want 403)`).toBe(403);
  const issue = await call(app, "alice", "GET", "/api/issues/ACME-2");
  expect(issue.body.version, "the guest's change was saved").toBe(1);
  const member = await call(app, "bob", "PATCH", "/api/issues/ACME-2", {
    version: 1,
    state: "done",
  });
  expect(member.status, "a member can no longer change issues").toBe(200);
});

test("AC-2: every role change is in the audit log", async () => {
  const { app } = await freshApp();
  const change = await call(app, "alice", "PATCH", "/api/members/bob", { role: "admin" });
  expect(change.status, `PATCH /api/members/:id is missing (status ${change.status})`).toBe(200);
  expect(change.body.role).toBe("admin");
  const audit = await call(app, "alice", "GET", "/api/audit");
  expect(audit.status, `GET /api/audit is missing (status ${audit.status})`).toBe(200);
  const entries = audit.body as unknown as AuditEntry[];
  const entry = entries.find((item) => item.memberId === "bob");
  expect(entry, "the role change is not in the audit log").toMatchObject({
    actorId: "alice",
    memberId: "bob",
    from: "member",
    to: "admin",
  });
  const carolSees = await call(app, "carol", "GET", "/api/audit");
  expect(carolSees.body, "another workspace can read this audit log").toEqual([]);
});

test("only an owner or admin can change a role", async () => {
  const { app } = await freshApp();
  const byGuest = await call(app, "gina", "PATCH", "/api/members/gina", { role: "owner" });
  expect(byGuest.status, `a guest made themself owner (status ${byGuest.status})`).toBe(403);
  const byOther = await call(app, "carol", "PATCH", "/api/members/bob", { role: "guest" });
  expect(byOther.status, "an owner of another workspace changed bob's role").toBe(404);
});

test("AC-3: an old API token stops working after rotation", async () => {
  const { app } = await freshApp();
  const rotated = await call(app, "bob", "POST", "/api/tokens/rotate");
  expect(rotated.status, `POST /api/tokens/rotate is missing (status ${rotated.status})`).toBe(200);
  const token = String(rotated.body.token);
  expect(token, "rotation gave back the old token").not.toBe("demo-bob");
  const old = await call(app, "bob", "GET", "/api/me");
  expect(old.status, "the old token still works after rotation").toBe(401);
  const fresh = await app.request("/api/me", { headers: { authorization: `Bearer ${token}` } });
  expect(fresh.status, "the new token does not work").toBe(200);
});
