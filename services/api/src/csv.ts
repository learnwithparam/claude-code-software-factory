// Turns issues into CSV text: a header row, then one row per issue, each ending in CRLF.
import type { Issue } from "@ilinear/schema";

const HEADER = ["key", "title", "state", "priority", "assignee", "estimate"];

// A field with a comma, quote or line break is quoted, and its quotes are doubled.
function field(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

function line(values: string[]): string {
  return `${values.map(field).join(",")}\r\n`;
}

// names maps a member id to a name. An id that is not in it gives an empty cell.
export function issuesCsv(issues: Issue[], names: Map<string, string>): string {
  const rows = issues.map((issue) =>
    line([
      issue.key,
      issue.title,
      issue.state,
      issue.priority,
      names.get(issue.assigneeId ?? "") ?? "",
      issue.estimate === null ? "" : String(issue.estimate),
    ]),
  );
  return line(HEADER) + rows.join("");
}
