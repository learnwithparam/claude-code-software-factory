// Builds CSV text. Each cell is escaped by RFC 4180, and rows end with CRLF.

function escapeCell(value: string | number | null): string {
  const text = value === null ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

// A title that starts with a formula sign gets a ' so a spreadsheet reads it as text.
function guardFormula(value: string | number | null): string | number | null {
  return typeof value === "string" && /^[=+\-@]/.test(value) ? `'${value}` : value;
}

export function buildCsv(header: string[], rows: (string | number | null)[][]): string {
  const titleColumn = header.indexOf("title");
  const guarded = rows.map((row) =>
    row.map((cell, index) => (index === titleColumn ? guardFormula(cell) : cell)),
  );
  return [header, ...guarded].map((row) => `${row.map(escapeCell).join(",")}\r\n`).join("");
}
