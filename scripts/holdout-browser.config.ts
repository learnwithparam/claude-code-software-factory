// The Playwright config for a ticket's hidden browser tests (holdout/<id>/*.spec.ts).
// It builds and serves the tree under test (ILINEAR_ROOT), but takes the specs from this repo,
// so a change under test can never edit the tests that grade it. Only scripts/holdout.ts runs it.
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { browserConfig } from "../e2e/browser-config";

// Playwright loads this file under Node, so Bun's import.meta.dir is not there.
const ROOT = fileURLToPath(new URL("..", import.meta.url));

const id = process.env.HOLDOUT_ID ?? "";

export default browserConfig({
  root: process.env.ILINEAR_ROOT ?? ROOT,
  testDir: join(ROOT, "holdout", id),
  testMatch: "**/*.spec.ts",
  outputDir: join(tmpdir(), `ilinear-holdout-${id}`),
});
