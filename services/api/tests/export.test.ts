// The CSV export: header and names, the board's filter, escaping and workspace scope.
import { describe, expect, test } from "bun:test";
import type { Filter, Issue } from "@ilinear/schema";
import { call, freshApp } from "./helpers";

type App = ReturnType<typeof freshApp>["app"];

const HEADER = "key,title,state,priority,assignee,estimate";

// The call helper parses JSON, so CSV is read as text here.
async function exportCsv(app: App, who: string, query = "") {
  const headers: Record<string, string> = who ? { authorization: `Bearer demo-${who}` } : {};
  const response = await app.request(`/api/issues/export.csv${query}`, { headers });
  const bytes = new Uint8Array(await response.arrayBuffer());
  const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
  return { status: response.status, headers: response.headers, text };
}

function filterQuery(filter: Filter): string {
  return `?filter=${encodeURIComponent(JSON.stringify(filter))}`;
}

// Only for files whose titles hold no new line.
function rowsOf(text: string): string[] {
  return text.split("\r\n").slice(1, -1);
}

// Makes one issue and returns the exported row for it, found by its key.
async function exportedRow(app: App, fields: Record<string, unknown>) {
  const created = (await call(app, "alice", "POST", "/api/issues", fields)).body as Issue;
  const { text } = await exportCsv(app, "alice");
  const row = text.slice(text.indexOf(`\r\n${created.key},`) + 2, -2);
  return { key: created.key, row };
}

describe("header and values", () => {
  test("the first row names the six columns", async () => {
    const { app } = freshApp();
    const result = await exportCsv(app, "alice");
    expect(result.status).toBe(200);
    expect(result.text.startsWith(`${HEADER}\r\n`)).toBe(true);
    expect(result.text.endsWith("\r\n")).toBe(true);
  });

  test("the reply is a CSV file download", async () => {
    const { app } = freshApp();
    const result = await exportCsv(app, "alice");
    expect(result.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(result.headers.get("content-disposition")).toBe('attachment; filename="issues.csv"');
  });

  test("the assignee cell holds the person's name", async () => {
    const { app } = freshApp();
    const result = await exportCsv(app, "alice");
    expect(rowsOf(result.text)[0]).toBe(
      "ACME-1,Login fails on Safari after password reset,backlog,none,Alice Park,1",
    );
  });

  test("a missing assignee and estimate are empty cells", async () => {
    const { app } = freshApp();
    const { key, row } = await exportedRow(app, { title: "Bare" });
    expect(row).toBe(`${key},Bare,backlog,none,,`);
  });

  test("an estimate of zero stays zero", async () => {
    const { app } = freshApp();
    const { key, row } = await exportedRow(app, { title: "Free", estimate: 0 });
    expect(row).toBe(`${key},Free,backlog,none,,0`);
  });
});

describe("filter", () => {
  test("only issues that match the filter are in the file", async () => {
    const { app } = freshApp();
    const query = filterQuery({ field: "state", op: "eq", value: "todo" });
    const listed = (await call(app, "alice", "GET", `/api/issues${query}`)).body as Issue[];
    const result = await exportCsv(app, "alice", query);
    expect(listed.length).toBeGreaterThan(0);
    expect(rowsOf(result.text).map((row) => row.split(",")[0])).toEqual(
      listed.map((issue) => issue.key),
    );
  });

  test("a filter that matches nothing gives the header alone", async () => {
    const { app } = freshApp();
    const query = filterQuery({ field: "title", op: "eq", value: "no such title" });
    expect((await exportCsv(app, "alice", query)).text).toBe(`${HEADER}\r\n`);
  });

  test("a bad filter gets the same 400 as the list", async () => {
    const { app } = freshApp();
    const listed = await call(app, "alice", "GET", "/api/issues?filter=nope");
    const result = await exportCsv(app, "alice", "?filter=nope");
    expect(result.status).toBe(400);
    expect(JSON.parse(result.text)).toEqual(listed.body);
  });
});

describe("escaping", () => {
  test.each([
    ["a comma", "one, two", '"one, two"'],
    ["a quote", 'say "hi"', '"say ""hi"""'],
    ["a line feed", "first\nsecond", '"first\nsecond"'],
    ["a carriage return", "first\rsecond", '"first\rsecond"'],
  ])("a title with %s is quoted", async (_name, title, cell) => {
    const { app } = freshApp();
    const { key, row } = await exportedRow(app, { title });
    expect(row).toBe(`${key},${cell},backlog,none,,`);
  });

  test("a name with a comma is quoted", async () => {
    const { app, db } = freshApp();
    db.query("UPDATE members SET name = ? WHERE id = ?").run("Park, Alice", "alice");
    const { key, row } = await exportedRow(app, { title: "Named", assigneeId: "alice" });
    expect(row).toBe(`${key},Named,backlog,none,"Park, Alice",`);
  });

  test.each(["=1+1", "+1", "-1", "@sum"])(
    "a title like the formula %s gets a leading apostrophe",
    async (title) => {
      const { app } = freshApp();
      const { key, row } = await exportedRow(app, { title });
      expect(row).toBe(`${key},'${title},backlog,none,,`);
    },
  );

  // The api trims titles, so a leading tab or CR can only reach the file through a name.
  test.each([
    ["tab", "\tEve", "'\tEve"],
    ["carriage return", "\rEve", '"\'\rEve"'],
  ])("a name starting with a %s gets a leading apostrophe", async (_label, name, cell) => {
    const { app, db } = freshApp();
    db.query("UPDATE members SET name = ? WHERE id = ?").run(name, "alice");
    const { key, row } = await exportedRow(app, { title: "Named", assigneeId: "alice" });
    expect(row).toBe(`${key},Named,backlog,none,${cell},`);
  });
});

describe("workspace scope", () => {
  test("issues from another workspace never appear", async () => {
    const { app } = freshApp();
    const acme = rowsOf((await exportCsv(app, "alice")).text);
    const globex = rowsOf((await exportCsv(app, "carol")).text);
    expect(acme.length).toBe(24);
    expect(acme.every((row) => row.startsWith("ACME-"))).toBe(true);
    expect(globex.length).toBe(8);
    expect(globex.every((row) => row.startsWith("GLOBEX-"))).toBe(true);
  });

  test("a filter cannot reach another workspace", async () => {
    const { app } = freshApp();
    const query = filterQuery({ field: "workspaceId", op: "eq", value: "ws-globex" });
    expect((await exportCsv(app, "alice", query)).text).toBe(`${HEADER}\r\n`);
  });

  test("an assignee from another workspace leaves the cell empty", async () => {
    const { app } = freshApp();
    const { key, row } = await exportedRow(app, { title: "Stray", assigneeId: "carol" });
    expect(row).toBe(`${key},Stray,backlog,none,,`);
  });

  test("a missing token gets 401", async () => {
    const { app } = freshApp();
    expect((await exportCsv(app, "")).status).toBe(401);
  });
});
