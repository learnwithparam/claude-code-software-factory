// Every test gets a guard: it fails the test on any console error, any page crash,
// and any 4xx or 5xx reply. A test that expects one status can allow just that one.
import { test as base, expect, type Page } from "@playwright/test";

type Options = { allowedStatus: number | null };

export const test = base.extend<Options & { guard: undefined }>({
  allowedStatus: [null, { option: true }],
  guard: [
    async ({ page, allowedStatus }, use) => {
      const problems: string[] = [];
      page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
      page.on("console", (message) => {
        if (message.type() !== "error") return;
        const allowed = allowedStatus && message.text().includes(`status of ${allowedStatus}`);
        if (!allowed) problems.push(`console error: ${message.text()}`);
      });
      page.on("response", (response) => {
        const status = response.status();
        if (status < 400 || status === allowedStatus) return;
        const method = response.request().method();
        problems.push(`${status} from ${method} ${response.url()}`);
      });
      await use(undefined);
      expect(problems, "the page had errors or failed requests").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

// Signs in the way a person does: open the sign-in page and pick a demo member.
export async function signInAs(page: Page, name: string): Promise<void> {
  await page.goto("/#/sign-in");
  await page.getByRole("button", { name: new RegExp(`^${name}\\b`) }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Board" })).toBeVisible();
}

// The seed: 24 Acme issues, 8 Globex issues.
export const SEED = { acmeIssues: 24, globexIssues: 8 };
