// ILI-106b: an owner or admin changes a member's role, and every change is in the audit log.
import { expect, test } from "bun:test";
import { callApi as call, freshApi } from "../lib";

const NOW = new Date("2026-12-07T12:00:00.000Z");

type AuditEntry = { actorId: string; memberId: string; from: string; to: string; at: string };

test("AC-1: an owner changes a role and gets the new role back", async () => {
  const { app } = await freshApi(NOW);
  const change = await call(app, "alice", "PATCH", "/api/members/bob", { role: "admin" });
  expect(change.status, `PATCH /api/members/:id is missing (status ${change.status})`).toBe(200);
  expect(change.body.role).toBe("admin");
});

test("AC-2: every role change writes one audit row", async () => {
  const { app } = await freshApi(NOW);
  await call(app, "alice", "PATCH", "/api/members/bob", { role: "admin" });
  const audit = await call(app, "alice", "GET", "/api/audit");
  expect(audit.status, `GET /api/audit is missing (status ${audit.status})`).toBe(200);
  const entries = audit.body as unknown as AuditEntry[];
  const rows = entries.filter((item) => item.memberId === "bob");
  expect(rows.length, "want exactly one audit row for the change").toBe(1);
  expect(rows[0]).toMatchObject({ actorId: "alice", memberId: "bob", from: "member", to: "admin" });
});

test("AC-4: a guest cannot change a role, even their own", async () => {
  const { app } = await freshApi(NOW);
  const byGuest = await call(app, "gina", "PATCH", "/api/members/gina", { role: "owner" });
  expect(byGuest.status, `a guest made themself owner (status ${byGuest.status})`).toBe(403);
});

test("AC-6: another workspace gets 404 and never sees this audit log", async () => {
  const { app } = await freshApi(NOW);
  await call(app, "alice", "PATCH", "/api/members/bob", { role: "admin" });
  const byOther = await call(app, "carol", "PATCH", "/api/members/bob", { role: "guest" });
  expect(byOther.status, "an owner of another workspace changed bob's role").toBe(404);
  const carolSees = await call(app, "carol", "GET", "/api/audit");
  expect(carolSees.body, "another workspace can read this audit log").toEqual([]);
});
