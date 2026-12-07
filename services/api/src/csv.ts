// A small CSV writer for the issue export. It follows RFC 4180.

export function csvField(value: string | number | null): string {
  const text = value === null ? "" : String(value);
  if (!/[",\r\n]/.test(text)) return text;
  return `"${text.replaceAll('"', '""')}"`;
}

export function csvText(header: string[], rows: (string | number | null)[][]): string {
  return [header, ...rows].map((row) => `${row.map(csvField).join(",")}\r\n`).join("");
}
