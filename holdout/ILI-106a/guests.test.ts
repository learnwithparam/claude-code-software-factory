// ILI-106a: a guest can read issues but cannot create or change them.
import { expect, test } from "bun:test";
import { callApi as call, freshApi } from "../lib";

const NOW = new Date("2026-12-07T12:00:00.000Z");

test("AC-1: a guest gets 403 on PATCH and the issue is unchanged", async () => {
  const { app } = await freshApi(NOW);
  const patch = await call(app, "gina", "PATCH", "/api/issues/ACME-2", {
    version: 1,
    state: "done",
  });
  expect(patch.status, `a guest changed an issue (status ${patch.status}, want 403)`).toBe(403);
  expect(patch.body.error, "a 403 needs an error message").toBeString();
  const issue = await call(app, "alice", "GET", "/api/issues/ACME-2");
  expect(issue.body.version, "the guest's change was saved").toBe(1);
});

test("AC-2: a guest gets 403 on POST and no issue is made", async () => {
  const { app } = await freshApi(NOW);
  const before = (await call(app, "alice", "GET", "/api/issues")).body as unknown as unknown[];
  const created = await call(app, "gina", "POST", "/api/issues", { title: "From a guest" });
  expect(created.status, `a guest created an issue (status ${created.status}, want 403)`).toBe(403);
  const after = (await call(app, "alice", "GET", "/api/issues")).body as unknown as unknown[];
  expect(after.length, "an issue was made anyway").toBe(before.length);
});

test("AC-4: a guest can still read issues", async () => {
  const { app } = await freshApi(NOW);
  expect((await call(app, "gina", "GET", "/api/issues")).status).toBe(200);
  expect((await call(app, "gina", "GET", "/api/issues/ACME-2")).status).toBe(200);
});

test("AC-5: a member can still change issues", async () => {
  const { app } = await freshApi(NOW);
  const member = await call(app, "bob", "PATCH", "/api/issues/ACME-2", {
    version: 1,
    state: "done",
  });
  expect(member.status, "a member can no longer change issues").toBe(200);
});
