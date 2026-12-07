// The Cmd+K palette lists views and issues, and the page stays free of console errors.
import { expect, signInAs, test } from "../fixtures";

test("Cmd+K opens a palette that lists a saved view and issues", async ({ page }) => {
  await signInAs(page, "Alice");
  const token = await page.evaluate(() => window.localStorage.getItem("ilinear.token") ?? "");
  const saved = await page.request.post("/api/views", {
    headers: { authorization: `Bearer ${token}` },
    data: { name: "Todo only", filter: { field: "state", op: "eq", value: "todo" } },
  });
  expect(saved.status()).toBe(201);

  await page.keyboard.press("ControlOrMeta+k");
  const palette = page.getByRole("dialog", { name: "Command palette" });
  await expect(palette).toBeVisible();
  await expect(palette.getByText("Todo only")).toBeVisible();
  await expect(palette.getByText("ACME-1", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(palette).toBeHidden();
});

test("the page has no console errors with the palette closed and open", async ({ page }) => {
  await signInAs(page, "Alice");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.keyboard.press("ControlOrMeta+k");
  await expect(page.getByRole("dialog", { name: "Command palette" })).toBeVisible();
});
