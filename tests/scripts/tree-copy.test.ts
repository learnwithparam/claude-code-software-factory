// exportTree must refuse a ref that does not exist. `git archive | tar` alone exits 0 on one and
// unpacks nothing, which made the walk's replay fail two tests for a reason nobody could see.
import { expect, test } from "bun:test";
import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { exportTree } from "../../scripts/tree-copy";

test("exportTree refuses a ref that does not exist and unpacks nothing", () => {
  const folder = mkdtempSync(join(tmpdir(), "tree-copy-"));
  expect(() => exportTree("checkpoint/99-nothing", folder)).toThrow("no such ref");
  expect(readdirSync(folder)).toEqual([]);
});
