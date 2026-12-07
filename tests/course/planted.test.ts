// A planted defect counts only when its hidden test fails for that defect's own reason.
// Here the 00 tree's ILI-101 test fails, but because the api crashes on load, not for the leak.
import { afterAll, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import rules from "../../checks/00-start";
import { exportTree } from "../../scripts/tree-copy";

const folder = mkdtempSync(join(tmpdir(), "planted-"));
afterAll(() => rmSync(folder, { recursive: true, force: true }));
const leakRule = () => rules.find((rule) => rule.says.startsWith("planted: ILI-101"));

test("a crash in place of the leak does not count as the planted ILI-101 defect", async () => {
  exportTree("checkpoint/00-start", folder);
  expect(await leakRule()?.test(folder)).toBe(true);
  const app = join(folder, "services/api/src/app.ts");
  writeFileSync(app, `throw new Error("the api would not start");\n${readFileSync(app, "utf8")}`);
  expect(await leakRule()?.test(folder)).toBe(false);
}, 300_000);
