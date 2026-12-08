// Tests for POST /api/tokens/rotate: a caller swaps their own token for a new one.
import { describe, expect, test } from "bun:test";
import { freshApp } from "./helpers";

type App = ReturnType<typeof freshApp>["app"];

async function send(app: App, token: string | null, method: string, path: string) {
  const headers: Record<string, string> = {};
  if (token) headers.authorization = `Bearer ${token}`;
  const response = await app.request(path, { method, headers });
  return { status: response.status, body: (await response.json()) as Record<string, string> };
}

async function rotate(app: App, token: string) {
  const result = await send(app, token, "POST", "/api/tokens/rotate");
  expect(result.status).toBe(200);
  return result.body.token;
}

describe("token rotation", () => {
  test("the old token gets 401 after rotating", async () => {
    const { app } = freshApp();
    await rotate(app, "demo-bob");
    expect((await send(app, "demo-bob", "GET", "/api/me")).status).toBe(401);
  });

  test("the new token works and picks the same member", async () => {
    const { app } = freshApp();
    const before = await send(app, "demo-bob", "GET", "/api/me");
    const token = await rotate(app, "demo-bob");
    const after = await send(app, token, "GET", "/api/me");
    expect(after.status).toBe(200);
    expect(after.body.id).toBe(before.body.id);
  });

  test("the new token differs from the old one and from the next one", async () => {
    const { app } = freshApp();
    const first = await rotate(app, "demo-bob");
    const second = await rotate(app, first);
    expect(first).not.toBe("demo-bob");
    expect(second).not.toBe(first);
  });

  test("another member's token still works", async () => {
    const { app } = freshApp();
    await rotate(app, "demo-bob");
    expect((await send(app, "demo-alice", "GET", "/api/me")).status).toBe(200);
  });

  test("rotating without a token gets 401", async () => {
    const { app } = freshApp();
    expect((await send(app, null, "POST", "/api/tokens/rotate")).status).toBe(401);
  });

  test("rotating with a bad token gets 401", async () => {
    const { app } = freshApp();
    expect((await send(app, "nope", "POST", "/api/tokens/rotate")).status).toBe(401);
  });
});
