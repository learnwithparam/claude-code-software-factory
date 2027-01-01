// Turns issues into CSV text for a spreadsheet.
import type { Issue } from "@ilinear/schema";

const HEADER = ["key", "title", "state", "priority", "assignee", "estimate"];

// A spreadsheet runs a cell that starts like this as a formula.
const FORMULA_START = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[",\r\n]/;

function cell(value: string): string {
  const safe = FORMULA_START.test(value) ? `'${value}` : value;
  return NEEDS_QUOTES.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

// Each row ends with CRLF, the last one too.
function line(row: string[]): string {
  const cells = row.map(cell);
  return `${cells.join(",")}\r\n`;
}

// names maps a member id to a name. An id that is not in it gives an empty cell.
export function issuesToCsv(issues: Issue[], names: Map<string, string>): string {
  const rows = issues.map((issue) => [
    issue.key,
    issue.title,
    issue.state,
    issue.priority,
    names.get(issue.assigneeId ?? "") ?? "",
    String(issue.estimate ?? ""),
  ]);
  const lines = [HEADER, ...rows].map(line);
  return lines.join("");
}
