// Tests that a guest can read issues but cannot create, edit or comment on them.
import { describe, expect, test } from "bun:test";
import { call, freshApp } from "./helpers";

function count(db: ReturnType<typeof freshApp>["db"], table: string): number {
  const row = db.query(`SELECT COUNT(*) AS total FROM ${table}`).get() as { total: number };
  return row.total;
}

function issueRow(db: ReturnType<typeof freshApp>["db"], id: string) {
  return db.query("SELECT * FROM issues WHERE id = ?").get(id);
}

const ISSUE = "iss-acme-1";

describe("guests cannot change issues", () => {
  test("a guest PATCH gets 403 and leaves the issue and outbox alone", async () => {
    const { app, db } = freshApp();
    const before = issueRow(db, ISSUE);
    const outboxBefore = count(db, "outbox");
    const reply = await call(app, "gina", "PATCH", `/api/issues/${ISSUE}`, {
      title: "Hacked",
      version: 1,
    });
    expect(reply.status).toBe(403);
    expect(typeof reply.body.error).toBe("string");
    expect(issueRow(db, ISSUE)).toEqual(before);
    expect(count(db, "outbox")).toBe(outboxBefore);
  });

  test("a guest cannot create an issue", async () => {
    const { app, db } = freshApp();
    const before = count(db, "issues");
    const reply = await call(app, "gina", "POST", "/api/issues", { title: "New" });
    expect(reply.status).toBe(403);
    expect(typeof reply.body.error).toBe("string");
    expect(count(db, "issues")).toBe(before);
  });

  test("a guest cannot comment on an issue", async () => {
    const { app, db } = freshApp();
    const before = count(db, "comments");
    const reply = await call(app, "gina", "POST", `/api/issues/${ISSUE}/comments`, {
      body: "hello",
    });
    expect(reply.status).toBe(403);
    expect(typeof reply.body.error).toBe("string");
    expect(count(db, "comments")).toBe(before);
  });

  test("a guest can still read the list and one issue", async () => {
    const { app } = freshApp();
    expect((await call(app, "gina", "GET", "/api/issues")).status).toBe(200);
    expect((await call(app, "gina", "GET", `/api/issues/${ISSUE}`)).status).toBe(200);
  });

  for (const who of ["owner", "admin", "member"]) {
    test(`a ${who} can create, edit and comment`, async () => {
      const { app, db } = freshApp();
      const id = `${who}-person`;
      db.query(
        "INSERT INTO members (id, workspace_id, name, email, role) VALUES (?, 'ws-acme', ?, ?, ?)",
      ).run(id, who, `${id}@acme.example`, who);
      db.query("INSERT INTO tokens (token, member_id) VALUES (?, ?)").run(`demo-${id}`, id);
      const created = await call(app, id, "POST", "/api/issues", { title: "Made" });
      expect(created.status).toBe(201);
      const edited = await call(app, id, "PATCH", `/api/issues/${ISSUE}`, {
        title: "Edited",
        version: 1,
      });
      expect(edited.status).toBe(200);
      const commented = await call(app, id, "POST", `/api/issues/${ISSUE}/comments`, {
        body: "hi",
      });
      expect(commented.status).toBe(201);
    });
  }

  test("a guest gets 404, not 403, for an issue in another workspace", async () => {
    const { app } = freshApp();
    const other = "iss-globex-1";
    const patch = await call(app, "gina", "PATCH", `/api/issues/${other}`, {
      title: "x",
      version: 1,
    });
    expect(patch.status).toBe(404);
    const comment = await call(app, "gina", "POST", `/api/issues/${other}/comments`, {
      body: "x",
    });
    expect(comment.status).toBe(404);
  });
});
