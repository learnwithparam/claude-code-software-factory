// The recordings manifest is pinned by its sha256 in docs/recordings.lock. A change to either
// file without the other fails here, so nobody can rewrite a recording and its hash quietly.
import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { LOCK, lockProblem, RECORDINGS } from "../../factory/recordings";

const ROOT = join(import.meta.dir, "..", "..");

test("docs/recordings.lock holds the sha256 of the recordings manifest", () => {
  expect(existsSync(join(ROOT, LOCK))).toBe(true);
  expect(lockProblem(join(ROOT, RECORDINGS))).toBeNull();
});
