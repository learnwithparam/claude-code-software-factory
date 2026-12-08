// Tests that owners and admins change roles, each change is audited, and nobody else can.
import { describe, expect, test } from "bun:test";
import { createApp } from "../src/app";
import { openDb, seed } from "../src/db";
import { call } from "./helpers";

const FIRST = new Date("2026-12-06T13:00:00.000Z");
const SECOND = new Date("2026-12-06T14:00:00.000Z");

function appAt(time: Date) {
  const db = openDb();
  seed(db, new Date("2026-12-06T12:00:00.000Z"));
  let current = time;
  const app = createApp(db, { log: () => {}, now: () => current });
  return {
    db,
    app,
    setTime(next: Date) {
      current = next;
    },
  };
}

function auditCount(db: ReturnType<typeof openDb>): number {
  const row = db.query("SELECT COUNT(*) AS total FROM audit_log").get() as { total: number };
  return row.total;
}

function roleOf(db: ReturnType<typeof openDb>, id: string): string {
  const row = db.query("SELECT role FROM members WHERE id = ?").get(id) as { role: string };
  return row.role;
}

describe("changing a member's role", () => {
  test("an owner changes a role and the members list shows it", async () => {
    const { app } = appAt(FIRST);
    const reply = await call(app, "alice", "PATCH", "/api/members/bob", { role: "admin" });
    expect(reply.status).toBe(200);
    expect(reply.body.role).toBe("admin");
    const list = await call(app, "alice", "GET", "/api/members");
    const bob = list.body.find((member: { id: string }) => member.id === "bob");
    expect(bob.role).toBe("admin");
  });

  test("an admin changes a role", async () => {
    const { app, db } = appAt(FIRST);
    db.query("UPDATE members SET role = 'admin' WHERE id = 'bob'").run();
    const reply = await call(app, "bob", "PATCH", "/api/members/gina", { role: "member" });
    expect(reply.status).toBe(200);
    expect(reply.body.role).toBe("member");
  });

  test("a change writes one audit row with actor, member, from, to and at", async () => {
    const { app, db } = appAt(FIRST);
    await call(app, "alice", "PATCH", "/api/members/bob", { role: "admin" });
    expect(auditCount(db)).toBe(1);
    const audit = await call(app, "alice", "GET", "/api/audit");
    expect(audit.body).toHaveLength(1);
    expect(audit.body[0]).toMatchObject({
      actorId: "alice",
      memberId: "bob",
      from: "member",
      to: "admin",
      at: FIRST.toISOString(),
    });
  });

  test("the audit log lists the newest change first", async () => {
    const { app, setTime } = appAt(FIRST);
    await call(app, "alice", "PATCH", "/api/members/bob", { role: "admin" });
    setTime(SECOND);
    await call(app, "alice", "PATCH", "/api/members/gina", { role: "member" });
    const audit = await call(app, "alice", "GET", "/api/audit");
    expect(audit.body.map((row: { memberId: string }) => row.memberId)).toEqual(["gina", "bob"]);
  });

  test("a member gets 403 and nothing changes", async () => {
    const { app, db } = appAt(FIRST);
    const reply = await call(app, "bob", "PATCH", "/api/members/gina", { role: "admin" });
    expect(reply.status).toBe(403);
    expect(roleOf(db, "gina")).toBe("guest");
    expect(auditCount(db)).toBe(0);
  });

  test("a guest cannot promote themselves", async () => {
    const { app, db } = appAt(FIRST);
    const reply = await call(app, "gina", "PATCH", "/api/members/gina", { role: "owner" });
    expect(reply.status).toBe(403);
    expect(roleOf(db, "gina")).toBe("guest");
    expect(auditCount(db)).toBe(0);
  });

  test("a role that does not exist gets 400 and no audit row", async () => {
    const { app, db } = appAt(FIRST);
    const reply = await call(app, "alice", "PATCH", "/api/members/bob", { role: "king" });
    expect(reply.status).toBe(400);
    expect(roleOf(db, "bob")).toBe("member");
    expect(auditCount(db)).toBe(0);
  });

  test("a member in another workspace gets 404", async () => {
    const { app, db } = appAt(FIRST);
    const reply = await call(app, "alice", "PATCH", "/api/members/carol", { role: "guest" });
    expect(reply.status).toBe(404);
    expect(roleOf(db, "carol")).toBe("owner");
    expect(auditCount(db)).toBe(0);
  });

  test("the audit log never shows another workspace's rows", async () => {
    const { app } = appAt(FIRST);
    await call(app, "carol", "PATCH", "/api/members/carol", { role: "admin" });
    const audit = await call(app, "alice", "GET", "/api/audit");
    expect(audit.body).toEqual([]);
    const own = await call(app, "carol", "GET", "/api/audit");
    expect(own.body).toHaveLength(1);
  });
});
