// pr-body.md: the review scorecard a human reads in two minutes.
// Each acceptance line mapped to the test that proves it, the non-goals left alone, the
// assumptions made, and the hotspots: the changed files that risk rates medium or higher.
// Code writes it from the run's own files, so nothing in it is a model's claim.

import { hotspots } from "./risk";
import type { Governance } from "./schema";
import type { Evidence } from "./verify";

export const SECTIONS = [
  "Acceptance criteria",
  "Non-goals untouched",
  "Assumptions",
  "Hotspots",
] as const;

// The bullet lines under one ## heading.
export function sectionLines(markdown: string, heading: string): string[] {
  const lines = markdown.split("\n");
  const start = lines.findIndex(
    (line) => line.trim().toLowerCase() === `## ${heading.toLowerCase()}`,
  );
  if (start === -1) return [];
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith("## "));
  const body = end === -1 ? rest : rest.slice(0, end);
  return body.map((line) => line.trim()).filter(Boolean);
}

// A list item is "- text", "* text" or "1. text". A spec may use any of them.
const LIST_ITEM = /^(?:[-*]|\d+\.)\s+/;

export function bullets(lines: string[]): string[] {
  const listed = lines.filter((line) => LIST_ITEM.test(line));
  return listed.map((line) => line.replace(LIST_ITEM, "").trim());
}

// "- AC-2: Only matching issues. Test: services/api/tests/export.test.ts" gives AC-2 -> that path.
export function testsFromSpec(spec: string): Map<string, string> {
  const tests = new Map<string, string>();
  for (const line of spec.split("\n")) {
    const match = line.match(/(AC-\d+)\b.*?\btests?:\s*(.+)$/i);
    if (!match) continue;
    const test = match[2].replaceAll("`", "").trim();
    if (test) tests.set(match[1], test);
  }
  return tests;
}

export type BodyInput = {
  id: string;
  title: string;
  acs: string[];
  spec: string;
  ticket: string;
  evidence: Evidence;
  governance: Governance;
};

function acceptanceRows(input: BodyInput): string[] {
  const tests = testsFromSpec(input.spec);
  const result = input.evidence.status === "GREEN" ? "pass" : "fail";
  const rows = input.acs.map((criterion) => {
    const test = tests.get(criterion);
    if (!test) return `| ${criterion} | none | no test named |`;
    return `| ${criterion} | \`${test}\` | ${result} |`;
  });
  return ["| AC | Test | Result |", "|---|---|---|", ...rows];
}

function listOr(lines: string[], empty: string): string[] {
  if (lines.length === 0) return [`- ${empty}`];
  return lines.map((line) => `- ${line}`);
}

export function composeBody(input: BodyInput): string {
  const nonGoals = bullets([
    ...sectionLines(input.spec, "Non-goals"),
    ...sectionLines(input.ticket, "Non-goals"),
  ]);
  const assumptions = bullets(sectionLines(input.spec, "Assumptions"));
  const spots = hotspots(input.evidence.files, input.governance);
  const head = input.evidence.head.slice(0, 12);
  return [
    `# ${input.id}: ${input.title}`,
    "",
    "## Acceptance criteria",
    "",
    ...acceptanceRows(input),
    "",
    "## Non-goals untouched",
    "",
    ...listOr([...new Set(nonGoals)], "none named in the ticket or the spec"),
    "",
    "## Assumptions",
    "",
    ...listOr(assumptions, "none written in the spec"),
    "",
    "## Hotspots",
    "",
    ...listOr(
      spots.map((spot) => `\`${spot.path}\` (${spot.tier})`),
      "none",
    ),
    "",
    "## Evidence",
    "",
    `verify ${input.evidence.status} on ${head}: ${input.evidence.gates.join(", ")}`,
    "",
  ].join("\n");
}

export type BodyCheck = { acs: string[]; evidence: Evidence; governance: Governance };

function acceptanceProblems(body: string, check: BodyCheck): string[] {
  const rows = sectionLines(body, "Acceptance criteria").filter((line) =>
    /^\|\s*AC-\d+/.test(line),
  );
  const problems: string[] = [];
  for (const criterion of check.acs) {
    const row = rows.find((line) => new RegExp(`^\\|\\s*${criterion}\\s*\\|`).test(line));
    const cells = row?.split("|").map((cell) => cell.trim()) ?? [];
    const test = cells[2] ?? "";
    const passed = cells[3] === "pass" && check.evidence.status === "GREEN";
    if (!test || test === "none" || !passed)
      problems.push(`${criterion} has no passing test listed`);
  }
  return problems;
}

function hotspotProblems(body: string, check: BodyCheck): string[] {
  const listed = bullets(sectionLines(body, "Hotspots"))
    .filter((line) => line !== "none")
    .map((line) => line.replace(/\s*\(.*\)$/, "").replaceAll("`", ""));
  const expected = hotspots(check.evidence.files, check.governance).map((spot) => spot.path);
  const missing = expected.filter((path) => !listed.includes(path));
  const extra = listed.filter((path) => !expected.includes(path));
  if (missing.length > 0)
    return [`hotspots leave out ${missing.join(", ")}, which risk rates medium or higher`];
  if (extra.length > 0) return [`hotspots list ${extra.join(", ")}, which risk rates low`];
  return [];
}

// Every reason a reviewer could not trust this body. Empty means it passes.
export function prBodyProblems(body: string, check: BodyCheck): string[] {
  const headings = SECTIONS.filter((heading) => !new RegExp(`^## ${heading}$`, "mi").test(body));
  if (headings.length > 0) return [`pr-body.md has no "## ${headings[0]}" section`];
  return [...acceptanceProblems(body, check), ...hotspotProblems(body, check)];
}
