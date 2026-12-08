// The hooks must work in any repo, so their code names no app folder and no hidden folder.
// Those paths live in .ai-sdlc/governance.json. Comments may name them, to explain.
import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../../scripts/structure";

const HOOKS = join(ROOT, ".claude", "hooks");
const FOLDER = /\b(apps|services|packages|holdout)\//;

// Each line of code, with whole-line comments and end-of-line comments taken off.
const codeLines = (text: string) =>
  text
    .split("\n")
    .filter((line) => !line.trim().startsWith("//"))
    .map((line) => line.replace(/\s\/\/\s.*$/, ""));

test("no hook names an app folder or the hidden folder in its code", () => {
  const files = readdirSync(HOOKS).filter((name) => name.endsWith(".ts"));
  expect(files.length).toBeGreaterThan(0);
  const named = files.flatMap((name) =>
    codeLines(readFileSync(join(HOOKS, name), "utf8"))
      .filter((line) => FOLDER.test(line))
      .map((line) => `${name}: ${line.trim()}`),
  );
  expect(named).toEqual([]);
});
