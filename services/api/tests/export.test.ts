// The CSV export: its header, the filter, the escaping and the workspace scope.
import { describe, expect, test } from "bun:test";
import type { Filter } from "@ilinear/schema";
import { call, freshApp } from "./helpers";

type App = ReturnType<typeof freshApp>["app"];

const HEADER = "key,title,state,priority,assignee,estimate";

async function exportCsv(app: App, who: string, filter?: Filter) {
  const query = filter ? `?filter=${encodeURIComponent(JSON.stringify(filter))}` : "";
  const response = await app.request(`/api/issues/export.csv${query}`, {
    headers: { authorization: `Bearer demo-${who}` },
  });
  return { status: response.status, headers: response.headers, text: await response.text() };
}

describe("CSV export", () => {
  test("AC-1: the file has a header row and names each assignee", async () => {
    const { app } = freshApp();
    const result = await exportCsv(app, "alice");
    expect(result.status).toBe(200);
    expect(result.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(result.headers.get("content-disposition")).toBe('attachment; filename="issues.csv"');
    const rows = result.text.split("\r\n");
    expect(rows.slice(0, 2)).toEqual([
      HEADER,
      "ACME-1,Login fails on Safari after password reset,backlog,none,Alice Park,1",
    ]);
  });

  test("AC-2: only issues that match the filter are in the file", async () => {
    const { app } = freshApp();
    const result = await exportCsv(app, "alice", { field: "state", op: "eq", value: "done" });
    expect(result.status).toBe(200);
    const keys = result.text.split("\r\n").map((row) => row.split(",")[0]);
    expect(keys).toEqual(["key", "ACME-5", "ACME-11", "ACME-17", "ACME-23", ""]);
  });

  test("AC-3: commas, quotes and new lines inside a title are escaped", async () => {
    const { app } = freshApp();
    for (const title of ["one, two", 'say "hi"', "first\nsecond"]) {
      await call(app, "bob", "POST", "/api/issues", { title });
    }
    const added: Filter = { field: "key", op: "in", value: ["ACME-25", "ACME-26", "ACME-27"] };
    const result = await exportCsv(app, "alice", added);
    expect(result.status).toBe(200);
    expect(result.text).toBe(
      [
        HEADER,
        'ACME-25,"one, two",backlog,none,,',
        'ACME-26,"say ""hi""",backlog,none,,',
        'ACME-27,"first\nsecond",backlog,none,,',
        "",
      ].join("\r\n"),
    );
  });

  test("AC-4: issues from another workspace never appear", async () => {
    const { app } = freshApp();
    const all = await exportCsv(app, "alice");
    expect(all.status).toBe(200);
    expect(all.text).not.toContain("GLOBEX-");
    const globexOnly: Filter = { field: "title", op: "contains", value: "Invoice" };
    expect((await exportCsv(app, "alice", globexOnly)).text).toBe(`${HEADER}\r\n`);
  });
});
