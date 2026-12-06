// The settings page lists the workspace with a masked signing key.
import { expect, signInAs, test } from "../fixtures";

test("settings shows the workspace name and a masked key", async ({ page }) => {
  await signInAs(page, "Alice");
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  const acme = page.locator(".workspace-row", { hasText: "Acme" });
  await expect(acme.locator(".workspace-title")).toHaveText("Acme");
  await expect(acme.locator("code")).toHaveText(/^\*+[a-z0-9]{4}$/);
});
