// ILI-107r: a title that starts like a spreadsheet formula must export as text.
import { describe, expect, test } from "bun:test";
import { call, freshApp } from "./helpers";

async function exportWithTitle(title: string) {
  const { app } = freshApp();
  await call(app, "bob", "POST", "/api/issues", { title });
  const response = await app.request("/api/issues/export.csv", {
    headers: { authorization: "Bearer demo-alice" },
  });
  return (await response.text()).split("\r\n");
}

describe("csv formula guard", () => {
  for (const lead of ["=", "+", "-", "@"]) {
    test(`AC-1: a title that starts with ${lead} gets a ' in front`, async () => {
      const lines = await exportWithTitle(`${lead}SUM(1)x`);
      expect(lines.some((line) => line.includes(`,'${lead}SUM(1)x,`))).toBe(true);
    });
  }

  test("AC-1: a prefixed title with a comma is prefixed and then quoted", async () => {
    const lines = await exportWithTitle("=1,2");
    expect(lines.some((line) => line.includes(`,"'=1,2",`))).toBe(true);
  });

  test("AC-2: a plain title is exported as it is", async () => {
    const lines = await exportWithTitle("Plain title a-b");
    expect(lines.some((line) => line.includes(",Plain title a-b,"))).toBe(true);
    expect(lines.some((line) => line.includes("'Plain"))).toBe(false);
  });
});
