// ILI-115 (browser part): the Cmd+K palette, in a real browser at 1440 and 375 wide.
// The fixture fails any test on a console error or a 4xx or 5xx reply, which is AC-3.
import { expect, signInAs, test } from "../../e2e/fixtures";

const ALICE = { authorization: "Bearer demo-alice" };
const URGENT = { field: "priority", op: "eq", value: "urgent" };

type Issue = { key: string; title: string };

test("AC-2: Cmd+K opens a palette that lists views and issues", async ({ page }, testInfo) => {
  // Both widths share one database, so each saves a view with its own name.
  const VIEW = { name: `Urgent at ${testInfo.project.name}`, filter: URGENT };
  const saved = await page.request.post("/api/views", { headers: ALICE, data: VIEW });
  expect(saved.status(), "POST /api/views saves the view").toBe(201);
  const listed = await page.request.get("/api/issues", { headers: ALICE });
  const body = (await listed.json()) as Issue[] | { issues: Issue[] };
  const issues = Array.isArray(body) ? body : body.issues;
  const first = issues.find((issue) => issue.key === "ACME-1");
  expect(first, "the seed has ACME-1").toBeDefined();

  await signInAs(page, "Alice");
  await page.keyboard.press("ControlOrMeta+k");
  const palette = page.getByRole("dialog");
  await expect(palette).toBeVisible();
  await expect(palette.getByText(VIEW.name)).toBeVisible();
  // A palette may list issues at once or only after a search. An input of type search is a
  // searchbox, not a textbox, so both are tried.
  const search = palette.getByRole("searchbox").or(palette.getByRole("textbox"));
  if ((await search.count()) > 0) await search.first().fill(first?.title ?? "");
  await expect(palette.getByText(first?.title ?? "").first()).toBeVisible();
});

test("AC-3: opening and closing the palette leaves the board with no errors", async ({ page }) => {
  await signInAs(page, "Alice");
  await page.keyboard.press("ControlOrMeta+k");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: "Board" })).toBeVisible();
});
