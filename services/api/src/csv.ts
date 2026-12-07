// Builds CSV text. Each cell is escaped by RFC 4180, and rows end with CRLF.

function escapeCell(value: string | number | null): string {
  const text = value === null ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function buildCsv(header: string[], rows: (string | number | null)[][]): string {
  return [header, ...rows].map((row) => `${row.map(escapeCell).join(",")}\r\n`).join("");
}
