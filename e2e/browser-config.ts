// One way to run browser tests on the real api and the real built page, on a fresh seeded
// database. The e2e suite and the browser holdouts both use it, so both start the app the same way.
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig, type PlaywrightTestConfig } from "@playwright/test";

// Ask the system for a free port once. Workers load the config again, so the
// first choice is kept in the environment and reused.
function freePort(): string {
  const script =
    "const server = require('net').createServer();" +
    "server.listen(0, () => {" +
    " console.log(server.address().port);" +
    " server.close(); });";
  const printed = execFileSync(process.execPath, ["-e", script]);
  return printed.toString().trim();
}

type Where = { root: string; testDir: string; testMatch: string; outputDir: string };

export function browserConfig(where: Where): PlaywrightTestConfig {
  process.env.E2E_PORT ??= freePort();
  process.env.E2E_DB ??= join(mkdtempSync(join(tmpdir(), "ilinear-e2e-")), "ilinear.sqlite");
  const port = process.env.E2E_PORT;
  const baseURL = `http://127.0.0.1:${port}`;
  // E2E_SERVER lets you swap the server command, for example to prove the tests fail without it.
  const serverCommand =
    process.env.E2E_SERVER ?? "bun run --cwd apps/web build && bun services/api/src/server.ts";
  return defineConfig({
    testDir: where.testDir,
    testMatch: where.testMatch,
    outputDir: where.outputDir,
    fullyParallel: false,
    workers: 1,
    forbidOnly: true,
    retries: 0,
    reporter: [["list"]],
    use: { baseURL, browserName: "chromium", trace: "retain-on-failure" },
    projects: [
      { name: "wide-1440", use: { viewport: { width: 1440, height: 900 } } },
      { name: "narrow-375", use: { viewport: { width: 375, height: 812 }, isMobile: true } },
    ],
    webServer: {
      command: serverCommand,
      cwd: where.root,
      url: `${baseURL}/api/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: "pipe",
      stderr: "pipe",
      env: { PORT: port, ILINEAR_DB: process.env.E2E_DB },
    },
  });
}
