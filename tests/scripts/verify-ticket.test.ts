// bun run verify with a ticket id grades that one ticket offline: its hidden tests, nothing else.
import { afterAll, expect, setDefaultTimeout, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "../../scripts/structure";
import { exportTree } from "../../scripts/tree-copy";

setDefaultTimeout(300_000);
const folders: string[] = [];
afterAll(() => {
  for (const folder of folders) rmSync(folder, { recursive: true, force: true });
});

function verifyTicket(root: string) {
  const result = Bun.spawnSync([process.execPath, "scripts/verify.ts", "ILI-125", "--root", root], {
    cwd: ROOT,
    stdout: "pipe",
    stderr: "pipe",
  });
  return { code: result.exitCode, output: result.stdout.toString() };
}

function treeAtStart(): string {
  const folder = mkdtempSync(join(tmpdir(), "verify-ticket-"));
  folders.push(folder);
  exportTree("checkpoint/00-start", folder);
  return folder;
}

test("verify ILI-125 fails before its patch and passes after", () => {
  const folder = treeAtStart();
  const before = verifyTicket(folder);
  expect(before.output).toContain("HOLDOUT ILI-125 status=FAIL");
  expect(before.code).toBe(1);
  const patch = join(ROOT, "finished/reference/ILI-125.patch");
  const apply = Bun.spawnSync(["git", "apply", patch], { cwd: folder, stderr: "pipe" });
  expect(apply.stderr.toString()).toBe("");
  const after = verifyTicket(folder);
  expect(after.output).toContain("HOLDOUT ILI-125 status=PASS");
  expect(after.code).toBe(0);
});
