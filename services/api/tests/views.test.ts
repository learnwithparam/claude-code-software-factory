// Saved views: a member saves a named filter, and lists only their own views.
import { describe, expect, test } from "bun:test";
import { call, freshApp } from "./helpers";

const FILTER = { field: "state", op: "eq", value: "todo" };

describe("saved views", () => {
  test("saving a view replies 201 with the new view", async () => {
    const { app } = freshApp();
    const reply = await call(app, "alice", "POST", "/api/views", {
      name: "My todo",
      filter: FILTER,
    });
    expect(reply.status).toBe(201);
    expect(reply.body.name).toBe("My todo");
    expect(reply.body.filter).toEqual(FILTER);
    expect(typeof reply.body.id).toBe("string");
  });

  test("a member lists only their own views", async () => {
    const { app } = freshApp();
    await call(app, "alice", "POST", "/api/views", { name: "Alice view", filter: FILTER });
    await call(app, "bob", "POST", "/api/views", { name: "Bob view", filter: FILTER });
    const alice = await call(app, "alice", "GET", "/api/views");
    expect(alice.status).toBe(200);
    expect(alice.body.map((view: { name: string }) => view.name)).toEqual(["Alice view"]);
    const carol = await call(app, "carol", "GET", "/api/views");
    expect(carol.body).toEqual([]);
  });

  test("an empty name gets 400", async () => {
    const { app } = freshApp();
    const reply = await call(app, "alice", "POST", "/api/views", { name: "   ", filter: FILTER });
    expect(reply.status).toBe(400);
    expect(typeof reply.body.error).toBe("string");
  });

  test("an invalid filter gets 400", async () => {
    const { app } = freshApp();
    const reply = await call(app, "alice", "POST", "/api/views", { name: "Bad", filter: { x: 1 } });
    expect(reply.status).toBe(400);
  });

  test("a request without a token gets 401", async () => {
    const { app } = freshApp();
    const reply = await call(app, "", "GET", "/api/views");
    expect(reply.status).toBe(401);
  });
});
