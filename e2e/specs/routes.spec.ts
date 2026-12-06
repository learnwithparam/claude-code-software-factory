// Walks every page route the app has. Each one must show its heading with no errors.
import { expect, signInAs, test } from "../fixtures";
import { PAGE_CHECKS, ROUTES } from "../routes";

for (const route of ROUTES) {
  test(`route ${route.pattern} renders`, async ({ page }) => {
    const check = PAGE_CHECKS[route.name];
    if (check.signedIn) await signInAs(page, "Alice");
    if (route.name === "issue") {
      const card = page.locator('[data-issue-key="ACME-3"]');
      const title = await card.locator(".card-title").textContent();
      await page.goto(`/${await card.getAttribute("href")}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(title ?? "");
      return;
    }
    await page.goto(`/${route.pattern}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(check.heading);
  });
}
