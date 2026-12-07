// Builds CSV text: quotes a field only when it needs it and ends every row with CRLF.
export function escapeField(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

// Puts a ' in front of text that a spreadsheet would run as a formula.
export function guardFormula(value: string): string {
  return /^[=+\-@]/.test(value) ? `'${value}` : value;
}

export function toCsv(rows: string[][]): string {
  return rows.map((row) => `${row.map(escapeField).join(",")}\r\n`).join("");
}
