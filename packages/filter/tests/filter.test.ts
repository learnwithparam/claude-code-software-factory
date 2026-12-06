import { describe, expect, test } from "bun:test";
import type { Filter, Issue } from "@ilinear/schema";
import { evaluate, matching } from "../src/index.ts";

function issue(changes: Partial<Issue>): Issue {
  return {
    id: "i1",
    workspaceId: "ws-acme",
    key: "ACME-1",
    title: "Fix the login page",
    description: "",
    state: "todo",
    priority: "high",
    assigneeId: null,
    cycleId: "c1",
    estimate: 3,
    labels: ["bug", "ui"],
    version: 1,
    createdAt: "2026-11-01T09:00:00.000Z",
    updatedAt: "2026-11-01T09:00:00.000Z",
    ...changes,
  };
}

const sample = issue({});

describe("field checks", () => {
  test("eq and neq on strings, numbers and null", () => {
    expect(evaluate({ field: "state", op: "eq", value: "todo" }, sample)).toBe(true);
    expect(evaluate({ field: "estimate", op: "eq", value: 3 }, sample)).toBe(true);
    expect(evaluate({ field: "assigneeId", op: "eq", value: null }, sample)).toBe(true);
    expect(evaluate({ field: "state", op: "neq", value: "done" }, sample)).toBe(true);
    expect(evaluate({ field: "estimate", op: "eq", value: "3" }, sample)).toBe(false);
  });

  test("a missing field counts as null", () => {
    expect(evaluate({ field: "nothing", op: "eq", value: null }, sample)).toBe(true);
    expect(evaluate({ field: "nothing", op: "gt", value: 0 }, sample)).toBe(false);
  });

  test("lists are equal item by item, objects equal nothing", () => {
    expect(evaluate({ field: "labels", op: "eq", value: ["bug", "ui"] }, sample)).toBe(true);
    expect(evaluate({ field: "labels", op: "eq", value: ["ui", "bug"] }, sample)).toBe(false);
    expect(evaluate({ field: "labels", op: "eq", value: { bug: true } }, sample)).toBe(false);
  });

  test("in needs a list", () => {
    expect(evaluate({ field: "priority", op: "in", value: ["high", "urgent"] }, sample)).toBe(true);
    expect(evaluate({ field: "priority", op: "in", value: "high" }, sample)).toBe(false);
  });

  test("gt and lt compare numbers with numbers and strings with strings", () => {
    expect(evaluate({ field: "estimate", op: "gt", value: 2 }, sample)).toBe(true);
    expect(evaluate({ field: "estimate", op: "lt", value: 2 }, sample)).toBe(false);
    expect(evaluate({ field: "estimate", op: "gt", value: "2" }, sample)).toBe(false);
    expect(evaluate({ field: "key", op: "lt", value: "ACME-2" }, sample)).toBe(true);
  });

  test("strings compare by UTF-16 code units, as JavaScript does", () => {
    const emoji = issue({ title: "🎉 party" });
    expect(evaluate({ field: "title", op: "lt", value: "ｱ" }, emoji)).toBe(true);
  });

  test("contains looks inside strings and lists", () => {
    expect(evaluate({ field: "title", op: "contains", value: "login" }, sample)).toBe(true);
    expect(evaluate({ field: "title", op: "contains", value: "Login" }, sample)).toBe(false);
    expect(evaluate({ field: "labels", op: "contains", value: "ui" }, sample)).toBe(true);
    expect(evaluate({ field: "estimate", op: "contains", value: 3 }, sample)).toBe(false);
  });
});

describe("and, or and matching", () => {
  const issues = [
    issue({ id: "a", state: "todo", estimate: 1 }),
    issue({ id: "b", state: "done", estimate: 5 }),
    issue({ id: "c", state: "todo", estimate: 8 }),
  ];

  test("and needs every child, or needs one", () => {
    const filter: Filter = {
      or: [
        {
          and: [
            { field: "state", op: "eq", value: "todo" },
            { field: "estimate", op: "gt", value: 4 },
          ],
        },
        { field: "id", op: "eq", value: "b" },
      ],
    };
    expect(matching(filter, issues)).toEqual(["b", "c"]);
  });

  test("an empty and matches all, an empty or matches none", () => {
    expect(matching({ and: [] }, issues)).toEqual(["a", "b", "c"]);
    expect(matching({ or: [] }, issues)).toEqual([]);
  });
});
