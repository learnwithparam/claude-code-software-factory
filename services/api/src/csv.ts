// Turns rows of cells into CSV text, escaped the RFC 4180 way.

function escapeCell(cell: string): string {
  if (!/[",\r\n]/.test(cell)) return cell;
  return `"${cell.replaceAll('"', '""')}"`;
}

// Every row ends with CRLF, the last one too.
export function toCsv(rows: string[][]): string {
  return rows.map((row) => `${row.map(escapeCell).join(",")}\r\n`).join("");
}
