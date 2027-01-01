// Signing in shows your own workspace's board, and only that. The board also saves it as CSV.
import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, SEED, signInAs, test } from "../fixtures";

// Clicks the download button and returns the saved file's name and its issue rows.
async function downloadCsv(page: Page) {
  const button = page.getByRole("button", { name: "Download CSV" });
  await expect(button).toBeVisible();
  const started = page.waitForEvent("download");
  await button.click();
  const download = await started;
  const text = await readFile(await download.path(), "utf8");
  return { name: download.suggestedFilename(), rows: text.split("\r\n").slice(1, -1) };
}

test("Download CSV saves every issue under All issues", async ({ page }) => {
  await signInAs(page, "Alice");
  const file = await downloadCsv(page);
  expect(file.name).toBe("issues.csv");
  expect(file.rows).toHaveLength(SEED.acmeIssues);
});

test("Download CSV saves only your issues under Assigned to me", async ({ page }) => {
  await signInAs(page, "Alice");
  await page.getByRole("button", { name: "Assigned to me" }).click();
  const cards = page.locator("[data-issue-key]");
  await expect(cards).not.toHaveCount(SEED.acmeIssues);
  const mine = await cards.count();
  const file = await downloadCsv(page);
  expect(file.rows).toHaveLength(mine);
  expect(file.rows.every((row) => row.includes(",Alice Park,"))).toBe(true);
});

test.describe("a download the api refuses", () => {
  test.use({ allowedStatus: 401 });

  test("shows why it failed", async ({ page }) => {
    await signInAs(page, "Alice");
    await expect(page.locator("[data-issue-key]")).toHaveCount(SEED.acmeIssues);
    await page.evaluate(() => localStorage.setItem("ilinear.token", "demo-nobody"));
    await page.getByRole("button", { name: "Download CSV" }).click();
    await expect(page.getByRole("alert")).toContainText("Could not download the CSV");
  });
});

test("Alice sees the Acme board and no Globex issues", async ({ page }) => {
  await signInAs(page, "Alice");
  const cards = page.locator("[data-issue-key]");
  await expect(cards).toHaveCount(SEED.acmeIssues);
  await expect(page.getByTestId("issue-count")).toHaveText(`${SEED.acmeIssues} issues`);
  await expect(page.locator('[data-issue-key="ACME-1"]')).toBeVisible();
  await expect(page.locator('[data-issue-key="ACME-24"]')).toBeAttached();
  await expect(page.locator('[data-issue-key^="GLOBEX-"]')).toHaveCount(0);
  await expect(page.getByText("Acme", { exact: true })).toBeVisible();
});

test("Carol sees the Globex board and no Acme issues", async ({ page }) => {
  await signInAs(page, "Carol");
  await expect(page.locator("[data-issue-key]")).toHaveCount(SEED.globexIssues);
  await expect(page.locator('[data-issue-key^="ACME-"]')).toHaveCount(0);
});

test("each state column counts its own cards", async ({ page }) => {
  await signInAs(page, "Alice");
  await expect(page.locator("[data-issue-key]")).toHaveCount(SEED.acmeIssues);
  const columns = page.locator("section.column");
  await expect(columns).toHaveCount(6);
  let total = 0;
  for (const column of await columns.all()) {
    const shown = Number(await column.locator(".column-count").textContent());
    await expect(column.locator("[data-issue-key]")).toHaveCount(shown);
    total += shown;
  }
  expect(total, "column counts add up to every Acme issue").toBe(SEED.acmeIssues);
});
