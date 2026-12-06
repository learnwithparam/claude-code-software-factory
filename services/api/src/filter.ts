// Runs a saved filter against issues in memory.
// packages/filter is the shared version; this small copy keeps the api standalone.
import type { Filter, Issue } from "@ilinear/schema";

function fieldValue(issue: Issue, field: string): unknown {
  return (issue as Record<string, unknown>)[field];
}

function contains(actual: unknown, expected: unknown): boolean {
  if (Array.isArray(actual)) return actual.includes(expected);
  if (typeof actual !== "string" || typeof expected !== "string") return false;
  return actual.toLowerCase().includes(expected.toLowerCase());
}

function compare(actual: unknown, operator: string, expected: unknown): boolean {
  switch (operator) {
    case "eq":
      return actual === expected;
    case "neq":
      return actual !== expected;
    case "in":
      return Array.isArray(expected) && expected.includes(actual);
    case "gt":
      return typeof actual === "number" && typeof expected === "number" && actual > expected;
    case "lt":
      return typeof actual === "number" && typeof expected === "number" && actual < expected;
    case "contains":
      return contains(actual, expected);
    default:
      return false;
  }
}

export function matches(issue: Issue, filter: Filter): boolean {
  if ("and" in filter) return filter.and.every((part) => matches(issue, part));
  if ("or" in filter) return filter.or.some((part) => matches(issue, part));
  return compare(fieldValue(issue, filter.field), filter.op, filter.value);
}
