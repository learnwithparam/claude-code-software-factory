// Seeded random inputs for each command. They aim at the places a port goes wrong:
// unicode that sorts differently by bytes and by UTF-16, numbers JSON can print two ways,
// nulls, wrong types, lists, ties and empty inputs.
import type { Filter, Issue } from "../../packages/schema/src/index.ts";
import type { Random } from "./random.ts";

// Text pieces: astral emoji (UTF-16 surrogates) next to high BMP letters is the classic trap.
const TEXT_PIECES = [
  "Fix",
  "login",
  "page",
  "🎉",
  "ｱ",
  "é",
  "e",
  "日本",
  "Ünï",
  "a",
  "Z",
  " ",
  "-",
];
const ORDER_TRAPS = ["ｱ", "🎉", "\uE000", "😀x", "\uFFFD"];
const LABELS = ["bug", "Bug", "ui", "api", "🔥", "ｱｲ"];
const STATES = ["backlog", "todo", "in_progress", "in_review", "done", "canceled"] as const;
const PRIORITIES = ["none", "low", "medium", "high", "urgent"] as const;
const ASSIGNEES = [null, "alice", "bob", "gina"];
const CYCLES = [null, "c1", "c2"];
// title is listed three times: it holds the unicode, so it gets more of the checks.
const FIELDS = [
  "id",
  "key",
  "title",
  "title",
  "title",
  "state",
  "priority",
  "assigneeId",
  "cycleId",
  "estimate",
  "labels",
  "version",
  "createdAt",
  "nothing",
] as const;
const OPERATORS = ["eq", "neq", "in", "gt", "lt", "contains"] as const;
// Values of the wrong type, or odd ones, mixed into filters.
const ODD_VALUES: unknown[] = [null, 0, 3, -1, 2.5, "3", "", true, false, ["bug"], [], { a: 1 }];

function joinPieces(random: Random, pieces: readonly string[], most: number): string {
  const count = random.int(0, most);
  return random.times(count, () => random.pick(pieces)).join("");
}

function text(random: Random, most: number): string {
  return joinPieces(random, TEXT_PIECES, most);
}

function timestamp(random: Random): string {
  const day = Date.UTC(2026, 0, 1) + random.int(0, 330) * 86_400_000;
  return new Date(day + random.int(0, 3) * 3_600_000).toISOString();
}

function makeIssue(random: Random, index: number): Issue {
  const labelCount = random.int(0, 3);
  return {
    id: `issue-${index}`,
    workspaceId: "ws-acme",
    key: `ACME-${random.int(1, 40)}`,
    title: text(random, 4),
    description: text(random, 3),
    state: random.pick(STATES),
    priority: random.pick(PRIORITIES),
    assigneeId: random.pick(ASSIGNEES),
    cycleId: random.pick(CYCLES),
    estimate: random.chance(0.2) ? null : random.int(0, 8),
    labels: random.times(labelCount, () => random.pick(LABELS)),
    version: random.int(1, 5),
    createdAt: timestamp(random),
    updatedAt: timestamp(random),
  };
}

function prefix(value: string, length: number): string {
  return Array.from(value).slice(0, length).join("");
}

// A value for a field: usually one a real issue has, so checks hit as often as they miss.
function fieldSample(random: Random, field: string, issues: Issue[]): unknown {
  if (random.chance(0.15) || issues.length === 0) return random.pick(ODD_VALUES);
  const record = random.pick(issues) as Record<string, unknown>;
  const value = record[field] ?? null;
  // Text that sorts one way by bytes and another by UTF-16, against the same text in titles.
  if (typeof value === "string" && random.chance(0.25)) return random.pick(ORDER_TRAPS);
  // Cut by code points, never inside an emoji: a lone surrogate is not valid UTF-8 JSON.
  if (typeof value === "string" && random.chance(0.3)) return prefix(value, random.int(0, 4));
  if (Array.isArray(value) && random.chance(0.5)) return value[0] ?? random.pick(LABELS);
  return value;
}

function fieldCheck(random: Random, issues: Issue[]): Filter {
  const field = random.pick(FIELDS);
  const operator = random.pick(OPERATORS);
  if (operator === "in" && random.chance(0.9)) {
    const choices = random.times(random.int(0, 3), () => fieldSample(random, field, issues));
    return { field, op: operator, value: choices };
  }
  return { field, op: operator, value: fieldSample(random, field, issues) };
}

function filterTree(random: Random, issues: Issue[], depth: number): Filter {
  if (depth >= 3 || random.chance(0.45)) return fieldCheck(random, issues);
  const children = random.times(random.int(0, 3), () => filterTree(random, issues, depth + 1));
  return random.chance(0.5) ? { and: children } : { or: children };
}

export function filterCase(random: Random): { filter: Filter; issues: Issue[] } {
  const issues = random.times(random.int(0, 30), () => makeIssue(random, random.int(1, 999)));
  return { filter: filterTree(random, issues, 0), issues };
}

// Keys that sort one way by bytes and another by UTF-16, plus escapes and the empty key.
const KEYS = [
  "id",
  "a",
  "B",
  "b",
  "_x",
  "10",
  "9",
  "",
  "é",
  "🎉",
  "ｱ",
  "日本",
  'q"t',
  "b\\s",
  "\t",
];
const STRING_PIECES = ["hi", "🎉", "ｱ", "é", "\n", "\t", '"', "\\", "\u0000", "\u001f", "\u007f"];
const MORE_STRING_PIECES = [" ", "日本語", " ", "/", "<", " "];
const ALL_STRING_PIECES = [...STRING_PIECES, ...MORE_STRING_PIECES];
// Numbers JavaScript prints in a way a plain Rust float print does not.
const ODD_NUMBERS = [0.1, 1e21, 1e-7, 1.5e-7, 123e-20, 5e-324, 1.7976931348623157e308, 2 ** 53 + 2];

function payloadString(random: Random): string {
  return joinPieces(random, ALL_STRING_PIECES, 4);
}

function payloadNumber(random: Random): number {
  const kind = random.int(0, 4);
  if (kind === 0) return random.int(-1000, 1000);
  if (kind === 1) return random.pick(ODD_NUMBERS);
  if (kind === 2) return (random.next() - 0.5) * 10 ** random.int(-9, 25);
  if (kind === 3) return Number((random.next() * 1000).toFixed(random.int(0, 4)));
  return 2 ** 53 + random.int(-50, 50) * 7;
}

function payloadObject(random: Random, depth: number): Record<string, unknown> {
  const record: Record<string, unknown> = {};
  for (let count = random.int(0, 5); count > 0; count--) {
    record[random.pick(KEYS)] = payloadValue(random, depth + 1);
  }
  return record;
}

function payloadValue(random: Random, depth: number): unknown {
  const kind = random.int(depth >= 4 ? 2 : 0, 6);
  if (kind === 0) return payloadObject(random, depth);
  if (kind === 1) return random.times(random.int(0, 4), () => payloadValue(random, depth + 1));
  if (kind === 2) return payloadString(random);
  if (kind === 3) return payloadNumber(random);
  if (kind === 4) return random.chance(0.5);
  if (kind === 5) return null;
  return payloadNumber(random);
}

export function canonicalCase(random: Random): { payload: unknown; key: string } {
  const payload = random.chance(0.85) ? payloadObject(random, 0) : payloadValue(random, 1);
  return { payload, key: payloadString(random) };
}

function cyclePoints(random: Random): number {
  if (random.chance(0.05)) return random.next() * 10 ** random.int(20, 24);
  if (random.chance(0.2)) return random.int(0, 160) / 4;
  return random.int(0, 40);
}

export function velocityCase(random: Random): {
  cycles: { id: string; endsAt: string; pointsDone: number }[];
  now: string;
} {
  const ends = random.times(4, () => timestamp(random));
  const cycles = random.times(random.int(0, 8), () => ({
    id: `c${random.int(1, 99)}`,
    // Picking from a short list makes ties, so the sort order of equal dates matters.
    endsAt: random.chance(0.4) ? random.pick(ends) : timestamp(random),
    pointsDone: cyclePoints(random),
  }));
  const now = random.chance(0.3) ? random.pick(ends) : timestamp(random);
  return { cycles, now };
}
