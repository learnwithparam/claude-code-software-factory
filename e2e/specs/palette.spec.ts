// The command palette: Cmd+K or Ctrl+K lists saved views and issues and jumps to one.
// The guard in the fixture fails each test on a console error, at both widths.
import type { APIRequestContext, Page } from "@playwright/test";
import { expect, SEED, signInAs, test } from "../fixtures";

// Both widths share one database, so each test saves under its own name.
async function saveView(request: APIRequestContext): Promise<string> {
  const name = `Two issues ${test.info().project.name} ${test.info().testId}`;
  const filter = JSON.stringify({ field: "key", op: "in", value: ["ACME-1", "ACME-3"] });
  const response = await request.post("/api/views", {
    headers: { authorization: "Bearer demo-alice" },
    data: { name, filter },
  });
  expect(response.status(), "POST /api/views status").toBe(201);
  return name;
}

async function openPalette(page: Page, keys: string) {
  await page.keyboard.press(keys);
  const palette = page.getByRole("dialog", { name: "Command palette" });
  await expect(palette).toBeVisible();
  return palette;
}

test("Cmd+K lists views and issues, and Escape closes it", async ({ page, request }) => {
  const name = await saveView(request);
  await signInAs(page, "Alice");
  const palette = await openPalette(page, "Meta+k");
  await expect(palette.getByRole("option", { name })).toBeVisible();
  await expect(palette.getByRole("option", { name: /ACME-24\b/ })).toBeAttached();
  await expect(palette.getByRole("option", { name: /GLOBEX-/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(palette).toBeHidden();
});

test("typing narrows the list, and Enter opens the picked issue", async ({ page }) => {
  await signInAs(page, "Alice");
  const palette = await openPalette(page, "Control+k");
  await palette.getByRole("combobox").fill("acme-2");
  // ACME-2 and ACME-20 to ACME-24.
  await expect(palette.getByRole("option")).toHaveCount(6);
  const selected = palette.getByRole("option", { selected: true }).locator(".issue-key");
  await page.keyboard.press("ArrowDown");
  await expect(selected).toHaveText("ACME-20");
  await page.keyboard.press("ArrowUp");
  await expect(selected).toHaveText("ACME-2");
  await page.keyboard.press("Enter");
  await expect(palette).toBeHidden();
  await expect(page.locator(".breadcrumb")).toContainText("ACME-2");
});

test("a picked view shows its name and only its issues", async ({ page, request }) => {
  const name = await saveView(request);
  await signInAs(page, "Alice");
  const cards = page.locator("[data-issue-key]");
  await expect(cards).toHaveCount(SEED.acmeIssues);
  const palette = await openPalette(page, "Meta+k");
  await palette.getByRole("combobox").fill(name.toUpperCase());
  await palette.getByRole("option", { name }).click();
  await expect(page).toHaveURL(/#\/board\?view=/);
  await expect(page.getByTestId("view-name")).toHaveText(name);
  await expect(cards).toHaveCount(2);
  await page.getByRole("link", { name: "Board", exact: true }).click();
  await expect(cards).toHaveCount(SEED.acmeIssues);
});

test("an unknown view says it was not found", async ({ page }) => {
  await signInAs(page, "Alice");
  await page.goto("/#/board?view=view-missing");
  await expect(page.getByRole("alert")).toContainText("not found");
});
