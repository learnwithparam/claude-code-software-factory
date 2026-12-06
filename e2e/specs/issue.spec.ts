// Changing a field on an issue saves it on the server: a reload still shows it.
import { expect, signInAs, test } from "../fixtures";

test("open ACME-1 and change its priority, and the change survives a reload", async ({ page }) => {
  await signInAs(page, "Alice");
  await page.locator('[data-issue-key="ACME-1"]').click();
  await expect(page.locator(".breadcrumb")).toContainText("ACME-1");
  await expect(page.getByRole("heading", { name: "Comments" })).toBeVisible();

  const priority = page.getByLabel("Priority");
  const before = await priority.inputValue();
  const after = before === "urgent" ? "low" : "urgent";
  const saved = page.waitForResponse((response) => {
    const isPatch = response.request().method() === "PATCH";
    return isPatch && response.url().includes("/api/issues/");
  });
  await priority.selectOption(after);
  const response = await saved;
  expect(response.status(), "PATCH status").toBe(200);
  const sent = response.request().postDataJSON();
  expect(sent.priority).toBe(after);
  expect(typeof sent.version, "PATCH sends the version it last saw").toBe("number");
  await expect(page.getByRole("status")).toHaveText("Saved.");

  await page.reload();
  await expect(page.locator(".breadcrumb")).toContainText("ACME-1");
  await expect(page.getByLabel("Priority")).toHaveValue(after);
});

test("a new comment shows up and stays after a reload", async ({ page }) => {
  await signInAs(page, "Bob");
  await page.locator('[data-issue-key="ACME-2"]').click();
  await expect(page.locator(".breadcrumb")).toContainText("ACME-2");
  const words = `Checked on ${test.info().project.name}, run ${Date.now()}`;
  await page.getByLabel("Add a comment").fill(words);
  await page.getByRole("button", { name: "Add comment" }).click();
  await expect(page.locator(".comment-body", { hasText: words })).toBeVisible();
  await page.reload();
  await expect(page.locator(".comment-body", { hasText: words })).toBeVisible();
});
