// A tree cannot pass a rule by weakening its own copy of the test that rule runs.
// The copy below fakes its guard test to pass and breaks the guard itself.
import { afterAll, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import rules from "../../checks/05-boundaries";
import { exportTree } from "../../scripts/tree-copy";

const folder = mkdtempSync(join(tmpdir(), "main-tests-"));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

test("a faked guard test with a broken guard still fails the guard rule", async () => {
  exportTree("HEAD", folder);
  // Enough passing tests to beat the rule's count, so only the source of the test decides.
  const cases = Array.from({ length: 25 }, (_, index) => `test("fine ${index}", () => {});`);
  const fake = `import { test } from "bun:test";\n${cases.join("\n")}\n`;
  writeFileSync(join(folder, "tests/hooks/guard.test.ts"), fake);
  const guard = join(folder, ".claude/hooks/guard.ts");
  const broken = readFileSync(guard, "utf8").replace(
    "export function decide(governance: Governance, call: ToolCall): Block | null {",
    "export function decide(governance: Governance, call: ToolCall): Block | null {\n  return null;",
  );
  writeFileSync(guard, broken);
  const rule = rules.find((each) => each.says.startsWith("the guard tests pass"));
  expect(rule).toBeDefined();
  expect(await rule?.test(folder)).toBe(false);
  // The tree's own (faked) test file is put back after the run.
  expect(readFileSync(join(folder, "tests/hooks/guard.test.ts"), "utf8")).toBe(fake);
}, 300_000);
