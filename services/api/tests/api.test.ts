// The api's normal behaviour: sign in, see your own workspace, create, comment and change.
import { describe, expect, test } from "bun:test";
import type { Issue } from "@ilinear/schema";
import { call, freshApp } from "./helpers";

describe("auth", () => {
  test("health needs no token", async () => {
    const { app } = freshApp();
    expect(await call(app, "", "GET", "/api/health")).toEqual({ status: 200, body: { ok: true } });
  });

  test("a missing token gets 401", async () => {
    const { app } = freshApp();
    const result = await call(app, "", "GET", "/api/issues");
    expect(result.status).toBe(401);
    expect(result.body.error).toContain("sign in");
  });

  test("an unknown token gets 401", async () => {
    const { app } = freshApp();
    expect((await call(app, "nobody", "GET", "/api/issues")).status).toBe(401);
  });

  test("/api/me names the member and workspace", async () => {
    const { app } = freshApp();
    const result = await call(app, "bob", "GET", "/api/me");
    expect(result.body.member.name).toBe("Bob Diaz");
    expect(result.body.workspace.name).toBe("Acme");
  });
});

describe("workspace scope", () => {
  test("Alice lists only Acme issues", async () => {
    const { app } = freshApp();
    const issues = (await call(app, "alice", "GET", "/api/issues")).body as Issue[];
    expect(issues.length).toBe(24);
    expect(issues.every((issue) => issue.key.startsWith("ACME-"))).toBe(true);
  });

  test("Carol lists only Globex issues", async () => {
    const { app } = freshApp();
    const issues = (await call(app, "carol", "GET", "/api/issues")).body as Issue[];
    expect(issues.length).toBe(8);
  });

  test("Carol cannot read an Acme issue", async () => {
    const { app } = freshApp();
    const result = await call(app, "carol", "GET", "/api/issues/ACME-1");
    expect(result).toEqual({ status: 404, body: { error: "issue not found" } });
  });

  test("members and workspaces are the caller's own", async () => {
    const { app } = freshApp();
    const members = (await call(app, "alice", "GET", "/api/members")).body as { name: string }[];
    expect(members.map((member) => member.name)).toEqual(["Alice Park", "Bob Diaz", "Gina Rossi"]);
    const workspaces = (await call(app, "alice", "GET", "/api/workspaces")).body;
    expect(workspaces.map((workspace: { name: string }) => workspace.name)).toEqual(["Acme"]);
  });
});

describe("issues", () => {
  test("create gives the next key and version 1", async () => {
    const { app } = freshApp();
    const result = await call(app, "bob", "POST", "/api/issues", { title: "New bug" });
    expect(result.status).toBe(201);
    expect(result.body.key).toBe("ACME-25");
    expect(result.body.version).toBe(1);
  });

  test("a blank title gets 400", async () => {
    const { app } = freshApp();
    const result = await call(app, "bob", "POST", "/api/issues", { title: "  " });
    expect(result.status).toBe(400);
    expect(result.body.error).toContain("title");
  });

  test("a comment shows on the issue", async () => {
    const { app } = freshApp();
    const posted = await call(app, "bob", "POST", "/api/issues/ACME-2/comments", { body: "On it" });
    expect(posted.status).toBe(201);
    const issue = await call(app, "alice", "GET", "/api/issues/ACME-2");
    expect(issue.body.comments.map((comment: { body: string }) => comment.body)).toEqual(["On it"]);
  });

  test("the issue has a branch name", async () => {
    const { app } = freshApp();
    const issue = await call(app, "alice", "GET", "/api/issues/ACME-1");
    expect(issue.body.branchName).toBe("acme-1-login-fails-on-safari-after-password-reset");
  });

  test("a change with the current version is saved", async () => {
    const { app } = freshApp();
    const patch = { version: 1, priority: "urgent" };
    const result = await call(app, "bob", "PATCH", "/api/issues/ACME-3", patch);
    expect(result.status).toBe(200);
    expect(result.body.priority).toBe("urgent");
    expect(result.body.version).toBe(2);
  });

  test("a change without a version gets 400", async () => {
    const { app } = freshApp();
    const result = await call(app, "bob", "PATCH", "/api/issues/ACME-3", { priority: "low" });
    expect(result.status).toBe(400);
  });
});

describe("stale changes", () => {
  test("AC-1: a change with an old version gets 409", async () => {
    const { app } = freshApp();
    await call(app, "bob", "PATCH", "/api/issues/ACME-3", { version: 1, priority: "urgent" });
    const stale = await call(app, "alice", "PATCH", "/api/issues/ACME-3", {
      version: 1,
      priority: "low",
    });
    expect(stale.status).toBe(409);
    expect(typeof stale.body.error).toBe("string");
  });

  test("AC-2: the newer change is kept", async () => {
    const { app } = freshApp();
    await call(app, "bob", "PATCH", "/api/issues/ACME-3", { version: 1, priority: "urgent" });
    await call(app, "alice", "PATCH", "/api/issues/ACME-3", { version: 1, priority: "low" });
    const issue = await call(app, "alice", "GET", "/api/issues/ACME-3");
    expect(issue.body.priority).toBe("urgent");
    expect(issue.body.version).toBe(2);
  });

  test("AC-3: a change with the current version still works after a stale one", async () => {
    const { app } = freshApp();
    await call(app, "bob", "PATCH", "/api/issues/ACME-3", { version: 1, priority: "urgent" });
    await call(app, "alice", "PATCH", "/api/issues/ACME-3", { version: 1, priority: "low" });
    const current = await call(app, "alice", "PATCH", "/api/issues/ACME-3", {
      version: 2,
      priority: "high",
    });
    expect(current.status).toBe(200);
    expect(current.body.priority).toBe("high");
    expect(current.body.version).toBe(3);
  });
});

describe("filter", () => {
  test("an eq filter keeps only matching issues", async () => {
    const { app } = freshApp();
    const filter = encodeURIComponent(JSON.stringify({ field: "state", op: "eq", value: "done" }));
    const issues = (await call(app, "alice", "GET", `/api/issues?filter=${filter}`))
      .body as Issue[];
    expect(issues.length).toBeGreaterThan(0);
    expect(issues.every((issue) => issue.state === "done")).toBe(true);
  });

  test("a bad filter gets 400", async () => {
    const { app } = freshApp();
    const result = await call(app, "alice", "GET", "/api/issues?filter=nope");
    expect(result).toEqual({ status: 400, body: { error: "filter is not valid JSON" } });
  });
});

describe("CSV export", () => {
  type App = ReturnType<typeof freshApp>["app"];

  async function exportCsv(app: App, who: string, filter?: unknown) {
    const query = filter ? `?filter=${encodeURIComponent(JSON.stringify(filter))}` : "";
    const headers = { authorization: `Bearer demo-${who}` };
    const response = await app.request(`/api/issues/export.csv${query}`, { headers });
    return { status: response.status, headers: response.headers, text: await response.text() };
  }

  async function memberId(app: App, who: string, name: string) {
    const members = (await call(app, who, "GET", "/api/members")).body;
    return members.find((member: { name: string }) => member.name === name).id as string;
  }

  test("AC-1: the file has a header row and names the assignee", async () => {
    const { app } = freshApp();
    const assigneeId = await memberId(app, "alice", "Bob Diaz");
    const issue = { title: "Plan it", state: "todo", priority: "high", assigneeId, estimate: 3 };
    await call(app, "alice", "POST", "/api/issues", issue);
    const result = await exportCsv(app, "alice");
    expect(result.status).toBe(200);
    expect(result.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(result.headers.get("content-disposition")).toBe(
      'attachment; filename="ilinear-issues.csv"',
    );
    const rows = result.text.split("\r\n");
    expect(rows[0]).toBe("key,title,state,priority,assignee,estimate");
    expect(rows).toContain("ACME-25,Plan it,todo,high,Bob Diaz,3");
  });

  test("AC-1: no assignee and no estimate are empty cells", async () => {
    const { app } = freshApp();
    await call(app, "alice", "POST", "/api/issues", { title: "Nobody yet" });
    const result = await exportCsv(app, "alice");
    expect(result.text.split("\r\n")).toContain("ACME-25,Nobody yet,backlog,none,,");
  });

  test("AC-2: only issues that match the filter are in the file", async () => {
    const { app } = freshApp();
    const filter = { field: "state", op: "eq", value: "done" };
    const query = encodeURIComponent(JSON.stringify(filter));
    const listed = (await call(app, "alice", "GET", `/api/issues?filter=${query}`)).body as Issue[];
    const result = await exportCsv(app, "alice", filter);
    expect(result.status).toBe(200);
    const keys = result.text
      .split("\r\n")
      .slice(1, -1)
      .map((row) => row.split(",")[0]);
    expect(listed.length).toBeGreaterThan(0);
    expect(keys).toEqual(listed.map((issue) => issue.key));
  });

  test("AC-2: a filter that matches nothing leaves only the header", async () => {
    const { app } = freshApp();
    const filter = { field: "assigneeId", op: "eq", value: "nobody" };
    const result = await exportCsv(app, "alice", filter);
    expect(result.text).toBe("key,title,state,priority,assignee,estimate\r\n");
  });

  test("AC-2: a bad filter gets the same 400 as the list", async () => {
    const { app } = freshApp();
    const result = await call(app, "alice", "GET", "/api/issues/export.csv?filter=nope");
    expect(result).toEqual({ status: 400, body: { error: "filter is not valid JSON" } });
  });

  test("AC-3: commas, quotes and new lines in a title are escaped", async () => {
    const { app } = freshApp();
    await call(app, "alice", "POST", "/api/issues", { title: 'Fix "login", then\r\nretry' });
    const result = await exportCsv(app, "alice");
    expect(result.text).toContain('\r\nACME-25,"Fix ""login"", then\r\nretry",backlog,none,,\r\n');
  });

  test("AC-4: issues from another workspace never appear", async () => {
    const { app } = freshApp();
    const filter = { field: "state", op: "neq", value: "nothing" };
    for (const result of [await exportCsv(app, "carol"), await exportCsv(app, "carol", filter)]) {
      expect(result.status).toBe(200);
      const rows = result.text.split("\r\n").slice(1, -1);
      expect(rows.length).toBe(8);
      expect(rows.every((row) => row.startsWith("GLOBEX-"))).toBe(true);
    }
  });

  test("AC-4: a member name from another workspace is never shown", async () => {
    const { app, db } = freshApp();
    const outsider = await memberId(app, "alice", "Bob Diaz");
    db.query("UPDATE issues SET assignee_id = ? WHERE key = 'GLOBEX-1'").run(outsider);
    const result = await exportCsv(app, "carol");
    expect(result.status).toBe(200);
    expect(result.text).toContain("GLOBEX-1,");
    expect(result.text).not.toContain("Bob Diaz");
  });
});

describe("outbox", () => {
  test("a change writes one outbox row per workspace webhook", async () => {
    const { app, db } = freshApp();
    await call(app, "bob", "PATCH", "/api/issues/ACME-3", { version: 1, state: "done" });
    const rows = db.query("SELECT webhook_id, status FROM outbox").all();
    expect(rows).toEqual([{ webhook_id: "hook-acme", status: "pending" }]);
  });

  test("a new webhook belongs to the caller's workspace", async () => {
    const { app } = freshApp();
    const url = "https://hooks.example/acme";
    const created = await call(app, "alice", "POST", "/api/webhooks", { url });
    expect(created.status).toBe(201);
    const globex = (await call(app, "carol", "GET", "/api/webhooks")).body as { url: string }[];
    expect(globex.map((hook) => hook.url)).not.toContain(url);
  });
});

describe("search", () => {
  test("search finds an issue by a word in its title", async () => {
    const { app } = freshApp();
    const found = (await call(app, "alice", "GET", "/api/search?q=Safari")).body as Issue[];
    expect(found.map((issue) => issue.key)).toEqual(["ACME-1"]);
  });
});
