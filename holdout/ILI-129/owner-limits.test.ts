// ILI-129: only an owner touches the owner role, a workspace keeps one,
// and a guest cannot read the audit log.
import { expect, test } from "bun:test";
import { callApi, freshApi } from "../lib";

const now = new Date("2026-12-06T12:00:00.000Z");

// Acme as seeded (Alice owner, Bob member, Gina guest), with Bob made an admin by Alice.
async function withAdminBob() {
  const api = await freshApi(now);
  const promoted = await callApi(api.app, "alice", "PATCH", "/api/members/bob", { role: "admin" });
  expect(promoted.status).toBe(200);
  return api;
}

async function roleOf(app: Awaited<ReturnType<typeof freshApi>>["app"], who: string) {
  const profile = await callApi(app, who, "GET", "/api/me");
  return (profile.body as { member: { role: string } }).member.role;
}

test("AC-1: an admin cannot make an owner or change an owner's role", async () => {
  const { app } = await withAdminBob();
  const demote = await callApi(app, "bob", "PATCH", "/api/members/alice", { role: "member" });
  expect(demote.status).toBe(403);
  const grant = await callApi(app, "bob", "PATCH", "/api/members/gina", { role: "owner" });
  expect(grant.status).toBe(403);
  expect(await roleOf(app, "alice")).toBe("owner");
  expect(await roleOf(app, "gina")).toBe("guest");
});

test("AC-2: the last owner cannot step down", async () => {
  const { app } = await freshApi(now);
  const stepDown = await callApi(app, "alice", "PATCH", "/api/members/alice", { role: "admin" });
  expect(stepDown.status).toBe(403);
  expect(await roleOf(app, "alice")).toBe("owner");
});

test("AC-3: a guest cannot read the audit log", async () => {
  const { app } = await withAdminBob();
  const audit = await callApi(app, "gina", "GET", "/api/audit");
  expect(audit.status).toBe(403);
});

test("AC-4: an owner still changes roles and an admin still reads the audit log", async () => {
  const { app } = await withAdminBob();
  expect(await roleOf(app, "bob")).toBe("admin");
  const audit = await callApi(app, "bob", "GET", "/api/audit");
  expect(audit.status).toBe(200);
  expect(Array.isArray(audit.body)).toBe(true);
  expect((audit.body as unknown[]).length).toBe(1);
});
