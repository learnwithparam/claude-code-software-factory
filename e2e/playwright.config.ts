// The browser tests run the real api and the real built page, on a fresh seeded database.
// Nothing is mocked: every click goes through the server and sqlite.
import { fileURLToPath } from "node:url";
import { browserConfig } from "./browser-config";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

export default browserConfig({
  root: ROOT,
  testDir: "./specs",
  testMatch: "**/*.spec.ts",
  outputDir: "../test-results",
});
