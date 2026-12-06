// A token the api does not know gets a 401, and the board sends you back to sign in.
import { expect, test } from "../fixtures";

test.use({ allowedStatus: 401 });

test("an unknown token is sent back to sign in", async ({ page }) => {
  await page.goto("/#/sign-in");
  await page.evaluate(() => localStorage.setItem("ilinear.token", "demo-nobody"));
  const refused = page.waitForResponse((response) => response.url().endsWith("/api/me"));
  await page.goto("/#/board");
  expect((await refused).status(), "status for an unknown token").toBe(401);
  await expect(page.getByRole("alert")).toHaveText("Your sign-in ran out. Pick a member again.");
  await expect(page.getByRole("heading", { level: 1, name: "Sign in to iLinear" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("ilinear.token"))).toBeNull();
});

test("the board without a token goes to sign in and calls no api", async ({ page }) => {
  const calls: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (url.includes("/api/")) calls.push(url);
  });
  await page.goto("/#/board");
  await expect(page.getByRole("heading", { level: 1, name: "Sign in to iLinear" })).toBeVisible();
  expect(calls, "api calls made with no token").toEqual([]);
});
