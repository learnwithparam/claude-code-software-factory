// Saved views: a member saves a named filter and lists only their own.
import { describe, expect, test } from "bun:test";
import { call, freshApp } from "./helpers";

const FILTER = JSON.stringify({ field: "priority", op: "eq", value: "urgent" });

function save(app: ReturnType<typeof freshApp>["app"], who: string, name: string, filter = FILTER) {
  return call(app, who, "POST", "/api/views", { name, filter });
}

describe("saved views", () => {
  test("saving a view replies 201 with the view, its filter stored as sent", async () => {
    const { app } = freshApp();
    const filter = '{ "field": "state", "op": "eq", "value": "todo" }';
    const result = await save(app, "alice", "To do", filter);
    expect(result.status).toBe(201);
    expect(result.body).toEqual({ id: expect.any(String), name: "To do", filter });
  });

  test("a member lists only their own views", async () => {
    const { app } = freshApp();
    const mine = await save(app, "alice", "Alice urgent");
    await save(app, "bob", "Bob urgent");
    await save(app, "carol", "Carol urgent");
    const result = await call(app, "alice", "GET", "/api/views");
    expect(result).toEqual({ status: 200, body: [mine.body] });
  });

  test("an empty name gets 400", async () => {
    const { app } = freshApp();
    const result = await save(app, "alice", "   ");
    expect(result.status).toBe(400);
    expect(result.body.error).toContain("name");
  });

  test("a name over 200 characters gets 400", async () => {
    const { app } = freshApp();
    expect((await save(app, "alice", "a".repeat(201))).status).toBe(400);
    expect((await save(app, "alice", "a".repeat(200))).status).toBe(201);
  });

  test("a filter that is not JSON gets 400", async () => {
    const { app } = freshApp();
    const result = await save(app, "alice", "Broken", "{nope");
    expect(result.status).toBe(400);
    expect(result.body.error).toContain("filter");
  });

  test("a filter with the wrong shape gets 400", async () => {
    const { app } = freshApp();
    const result = await save(app, "alice", "Broken", '{"field":"state","op":"like"}');
    expect(result.status).toBe(400);
    expect(result.body.error).toContain("filter");
  });

  test("a name the member already uses gets 409, but another member may use it", async () => {
    const { app } = freshApp();
    await save(app, "alice", "Mine");
    expect((await save(app, "alice", "Mine")).status).toBe(409);
    expect((await save(app, "bob", "Mine")).status).toBe(201);
  });

  test("only a signed-in member can save a view", async () => {
    const { app } = freshApp();
    expect((await save(app, "", "Mine")).status).toBe(401);
    expect((await save(app, "alice", "Mine")).status).toBe(201);
  });
});
