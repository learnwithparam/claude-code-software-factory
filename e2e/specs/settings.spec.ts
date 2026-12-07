// The settings page lists each workspace. The signing key never reaches the browser (ILI-101).
import { expect, signInAs, test } from "../fixtures";

test("settings shows the workspace name and no signing key", async ({ page }) => {
  await signInAs(page, "Alice");
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  const acme = page.locator(".workspace-row", { hasText: "Acme" });
  await expect(acme.locator(".workspace-title")).toHaveText("Acme");
  await expect(acme.locator("code")).toHaveCount(0);
});
