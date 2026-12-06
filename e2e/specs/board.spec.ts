// Signing in shows your own workspace's board, and only that.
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
