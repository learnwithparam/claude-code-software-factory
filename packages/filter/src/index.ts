// The issue filter: a small tree of and, or and field checks, run against one issue.
// crates/ilinear-engine ports this file (the `filter` command), so every rule is spelled out:
//
// - A field is the issue's own value for that name. A missing field counts as null.
// - eq: null equals null. Strings, numbers and booleans are equal when ===. Two lists are equal
//   when they have the same length and each pair is equal, in order. An object equals nothing.
// - neq: the opposite of eq.
// - in: the value must be a list; true when some item is eq to the field.
// - gt and lt: two numbers compare as numbers. Two strings compare as JavaScript does, by
//   UTF-16 code units (so an emoji sorts before "ｱ"). Any other pair, null included, is false.
// - contains: on a string field with a string value, true when the value is a substring (case
//   counts; "" is in every string). On a list field, true when some item is eq to the value.
//   Anything else is false.
// - and: every child matches (an empty and matches). or: some child matches (an empty or does not).
import type { Filter, Issue } from "@ilinear/schema";

type FieldCheck = Extract<Filter, { field: string }>;

export function evaluate(filter: Filter, issue: Issue): boolean {
  if ("and" in filter) return filter.and.every((child) => evaluate(child, issue));
  if ("or" in filter) return filter.or.some((child) => evaluate(child, issue));
  return checkField(filter, issue);
}

// The ids of the issues that match, in the order they came in.
export function matching(filter: Filter, issues: Issue[]): string[] {
  return issues.filter((issue) => evaluate(filter, issue)).map((issue) => issue.id);
}

function fieldValue(issue: Issue, field: string): unknown {
  if (!Object.hasOwn(issue, field)) return null;
  const value: unknown = issue[field as keyof Issue];
  return value ?? null;
}

function checkField(check: FieldCheck, issue: Issue): boolean {
  const actual = fieldValue(issue, check.field);
  const expected = check.value ?? null;
  switch (check.op) {
    case "eq":
      return equal(actual, expected);
    case "neq":
      return !equal(actual, expected);
    case "in":
      return Array.isArray(expected) && expected.some((item) => equal(actual, item));
    case "gt":
      return isOrdered(expected, actual);
    case "lt":
      return isOrdered(actual, expected);
    case "contains":
      return contains(actual, expected);
  }
}

export function equal(left: unknown, right: unknown): boolean {
  if (Array.isArray(left) && Array.isArray(right)) {
    if (left.length !== right.length) return false;
    return left.every((item, index) => equal(item, right[index]));
  }
  if (isObject(left) || isObject(right)) return false;
  return (left ?? null) === (right ?? null);
}

// True when smaller < larger, for two numbers or two strings only.
function isOrdered(smaller: unknown, larger: unknown): boolean {
  const bothNumbers = typeof smaller === "number" && typeof larger === "number";
  const bothStrings = typeof smaller === "string" && typeof larger === "string";
  if (bothNumbers || bothStrings) return (smaller as number | string) < (larger as number | string);
  return false;
}

function contains(actual: unknown, expected: unknown): boolean {
  if (typeof actual === "string") return typeof expected === "string" && actual.includes(expected);
  if (Array.isArray(actual)) return actual.some((item) => equal(item, expected));
  return false;
}

function isObject(value: unknown): boolean {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
