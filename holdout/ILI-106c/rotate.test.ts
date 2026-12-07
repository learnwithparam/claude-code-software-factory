// ILI-106c: rotating my API token makes the old one stop working at once.
import { expect, test } from "bun:test";
import { callApi as call, freshApi } from "../lib";

const NOW = new Date("2026-12-07T12:00:00.000Z");

async function rotate(app: Awaited<ReturnType<typeof freshApi>>["app"], who: string) {
  const rotated = await call(app, who, "POST", "/api/tokens/rotate");
  expect(rotated.status, `POST /api/tokens/rotate is missing (status ${rotated.status})`).toBe(200);
  return String(rotated.body.token);
}

const meWith = (app: Awaited<ReturnType<typeof freshApi>>["app"], token: string) =>
  app.request("/api/me", { headers: { authorization: `Bearer ${token}` } });

test("AC-1: after rotation the old token gets 401", async () => {
  const { app } = await freshApi(NOW);
  await rotate(app, "bob");
  const old = await call(app, "bob", "GET", "/api/me");
  expect(old.status, "the old token still works after rotation").toBe(401);
});

test("AC-2: the new token works and picks the same member", async () => {
  const { app } = await freshApi(NOW);
  const token = await rotate(app, "bob");
  const fresh = await meWith(app, token);
  expect(fresh.status, "the new token does not work").toBe(200);
  expect(((await fresh.json()) as { member: { id: string } }).member.id).toBe("bob");
});

test("AC-3: the new token is not the old one", async () => {
  const { app } = await freshApi(NOW);
  const token = await rotate(app, "bob");
  expect(token, "rotation gave back the old token").not.toBe("demo-bob");
});

test("AC-4: rotating one member's token leaves the others working", async () => {
  const { app } = await freshApi(NOW);
  await rotate(app, "bob");
  expect((await call(app, "alice", "GET", "/api/me")).status).toBe(200);
});
