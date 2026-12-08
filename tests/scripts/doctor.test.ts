// The doctor on a machine with a cut-down PATH. Tools it must find are linked in one by one.
import { afterAll, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MIN_CLAUDE_CODE } from "../../config/claude-code";
import { ROOT } from "../../scripts/structure";

const folders: string[] = [];
afterAll(() => {
  for (const folder of folders) rmSync(folder, { recursive: true, force: true });
});

// A PATH holding only the named tools, linked from where this machine has them.
function pathWith(tools: string[]): string {
  const folder = mkdtempSync(join(tmpdir(), "doctor-path-"));
  folders.push(folder);
  for (const tool of tools) {
    const found = Bun.which(tool);
    if (found) symlinkSync(found, join(folder, tool));
  }
  return folder;
}

function doctor(
  tools: string[],
  flags: string[] = [],
  extra: Record<string, string> = {},
  cwd = ROOT,
) {
  const env: Record<string, string> = {
    HOME: process.env.HOME ?? "",
    PATH: pathWith(tools),
    ...extra,
  };
  const result = Bun.spawnSync([process.execPath, join(ROOT, "scripts/doctor.ts"), ...flags], {
    cwd,
    env,
  });
  return { code: result.exitCode, output: result.stdout.toString() };
}

test("with no claude on the PATH, Claude Code is a FAIL line", () => {
  const result = doctor(["git", "cargo"]);
  expect(result.output).toContain("FAIL  Claude Code not found");
  expect(result.code).toBe(1);
});

test("with no cargo on the PATH, Rust is a FAIL line", () => {
  const result = doctor(["git"], ["--ci"]);
  expect(result.output).toContain("FAIL  Rust cargo not found");
  expect(result.code).toBe(1);
});

test("a key in the shell is an info line that never says unset", () => {
  const result = doctor(["git", "cargo"], ["--ci"], { ANTHROPIC_API_KEY: "placeholder" });
  expect(result.output).toContain(
    "info  ANTHROPIC_API_KEY is set: headless runs will use this key.",
  );
  expect(result.output.toLowerCase()).not.toContain("unset");
});

test("the tested-on comment names the version the code checks", () => {
  const config = readFileSync(join(ROOT, "config/claude-code.ts"), "utf8");
  expect(config).toContain(`tested on (${MIN_CLAUDE_CODE},`);
});

test("a clone with no checkpoint tags is a FAIL line that says how to fetch them", () => {
  const clone = mkdtempSync(join(tmpdir(), "doctor-clone-"));
  folders.push(clone);
  Bun.spawnSync(["git", "init", "-q", clone]);
  const result = doctor(["git", "cargo"], ["--ci"], {}, clone);
  expect(result.output).toContain("FAIL  0 checkpoint tags");
  expect(result.output).toContain("git fetch --tags --force origin");
  expect(result.code).toBe(1);
});
