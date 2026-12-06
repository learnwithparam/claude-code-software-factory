// Browser tests on the real api and the real built page, at 1440 and 375 wide.
// Before they run: the specs must not fake anything, and they must type check.
import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../structure";

const E2E = join(ROOT, "e2e");

// Ways a browser test can pass without testing anything real.
const BANNED: { pattern: RegExp; why: string }[] = [
  { pattern: /\.route\(|routeFromHAR/, why: "mocks the network" },
  { pattern: /waitForTimeout\(/, why: "waits a fixed time instead of for a real change" },
  { pattern: /\.(skip|only|fixme)\(/, why: "turns a test off or hides the others" },
  { pattern: /toHaveScreenshot|toMatchSnapshot/, why: "trusts a saved picture as the truth" },
];

function specFiles(folder: string): string[] {
  return readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((name) => name.endsWith(".ts"))
    .map((name) => join(folder, name));
}

function fakes(): string[] {
  const found: string[] = [];
  for (const file of specFiles(E2E)) {
    const lines = readFileSync(file, "utf8").split("\n");
    lines.forEach((line, index) => {
      for (const rule of BANNED) {
        if (rule.pattern.test(line)) found.push(`${file}:${index + 1}: ${rule.why}`);
      }
    });
  }
  return found;
}

function run(command: string[], quiet = false): number {
  const result = Bun.spawnSync(command, {
    cwd: ROOT,
    stdout: quiet ? "pipe" : "inherit",
    stderr: quiet ? "pipe" : "inherit",
    env: { ...process.env, CI: "1" },
  });
  if (quiet && result.exitCode !== 0) console.error(String(result.stderr));
  return result.exitCode ?? 1;
}

const problems = fakes();
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
if (run(["bunx", "tsc", "--noEmit", "-p", "e2e/tsconfig.json"]) !== 0) process.exit(1);
if (run(["bunx", "playwright", "install", "chromium"], true) !== 0) process.exit(1);
const exitCode = run(["bunx", "playwright", "test", "-c", "e2e/playwright.config.ts"]);
// The build is only for the test. scripts/readable.ts reads every .js file it finds,
// and a minified bundle is not meant to be read, so it goes away again.
rmSync(join(ROOT, "apps", "web", "dist"), { recursive: true, force: true });
process.exit(exitCode);
