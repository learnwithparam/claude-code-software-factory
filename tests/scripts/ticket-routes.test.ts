// The ticket-routes step catches a ticket whose route differs from its hidden test.
import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findDrift, routePattern } from "../../scripts/ticket-routes";

const HIDDEN_TEST = `await call(app, "alice", "PATCH", "/api/members/bob", { role: "admin" });
await call(app, "bob", "POST", "/api/issues/\${key}/comments");`;

// A tiny repo with one ticket, one child ticket and one hidden test.
function repo(childTicket: string): string {
  const root = mkdtempSync(join(tmpdir(), "ticket-routes-"));
  mkdirSync(join(root, "backlog"));
  mkdirSync(join(root, "holdout", "ILI-106"), { recursive: true });
  writeFileSync(join(root, "backlog", "ILI-106.md"), "# ILI-106: roles\n");
  writeFileSync(join(root, "backlog", "ILI-106b.md"), childTicket);
  writeFileSync(join(root, "holdout", "ILI-106", "roles.test.ts"), HIDDEN_TEST);
  return root;
}

const SERVED = [{ method: "POST", pattern: routePattern("/api/issues/:key/comments") }];

test("the old ILI-106b text, which named /role, is caught", () => {
  const drift = findDrift(repo("Add PATCH /api/members/:id/role."), SERVED);
  expect(drift).toEqual([{ ticket: "ILI-106", method: "PATCH", path: "/api/members/bob" }]);
});

test("a child ticket that names the route the test calls passes", () => {
  expect(findDrift(repo("Add PATCH /api/members/:id."), SERVED)).toEqual([]);
});

test("a route the app already serves needs no ticket line", () => {
  const drift = findDrift(repo("Add PATCH /api/members/:id."), []);
  const template = ["/api/issues/", "$", "{key}", "/comments"].join("");
  expect(drift.map((item) => item.path)).toEqual([template]);
});
