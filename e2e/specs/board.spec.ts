// Signing in shows your own workspace's board, and only that.
import { readFile } from "node:fs/promises";
import { expect, SEED, signInAs, test } from "../fixtures";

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

test("Export CSV downloads the issues the board shows", async ({ page }) => {
  await signInAs(page, "Alice");
  await expect(page.locator("[data-issue-key]")).toHaveCount(SEED.acmeIssues);
  await page.getByRole("button", { name: /^Assigned to me/ }).click();
  const shown = await page
    .locator("[data-issue-key]")
    .evaluateAll((cards) => cards.map((card) => card.getAttribute("data-issue-key")));
  const waiting = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  const download = await waiting;
  expect(download.suggestedFilename()).toBe("ilinear-issues.csv");
  const rows = (await readFile(await download.path(), "utf8")).split("\r\n");
  expect(rows[0]).toBe("key,title,state,priority,assignee,estimate");
  const keys = rows.slice(1, -1).map((row) => row.split(",")[0]);
  expect(keys.sort()).toEqual(shown.sort());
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
