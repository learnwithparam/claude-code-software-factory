// Each lesson page's "Prove it" step must work for a learner who starts at the lesson's start tag.
// That tree has no check rules for the lesson yet, so the page must copy them from the tag first.
import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "../../scripts/structure";

const TAGS = [
  "00-start",
  "01-blueprint",
  "02-memory",
  "03-specs",
  "04-skills",
  "05-boundaries",
  "06-subagents",
  "07-gates",
  "08-capstone",
];

function run(cwd: string, command: string[]) {
  const done = Bun.spawnSync(command, { cwd, stdout: "pipe", stderr: "pipe" });
  return { code: done.exitCode, text: `${done.stdout}${done.stderr}` };
}

const scratch = mkdtempSync(join(tmpdir(), "verify-step-"));
afterAll(() => {
  run(ROOT, ["git", "worktree", "prune"]);
  rmSync(scratch, { recursive: true, force: true });
});

describe("the Prove it step of each lesson page", () => {
  for (let lesson = 1; lesson <= 8; lesson++) {
    const number = String(lesson).padStart(2, "0");
    const page = readdirSync(join(ROOT, "docs/learner")).find((name) => name.startsWith(number));
    const text = readFileSync(join(ROOT, "docs/learner", page ?? ""), "utf8");

    test(`lesson ${number} copies its check rules, then verifies, from its start tag`, () => {
      const copy = text.match(
        /^git checkout (main) -- checks finished docs\/recordings\.lock((?: [\w./-]+)*)$/m,
      );
      expect(copy?.[1]).toBe("main");
      // A test file the page also copies must exist in main, or the learner's checkout fails.
      for (const path of (copy?.[2] ?? "").split(" ").filter(Boolean)) {
        expect(run(ROOT, ["git", "cat-file", "-e", `HEAD:${path}`]).code).toBe(0);
      }
      expect(text.indexOf(copy?.[0] ?? "")).toBeLessThan(text.indexOf(`bun run verify ${number}`));

      const tree = join(scratch, number);
      expect(
        run(ROOT, [
          "git",
          "worktree",
          "add",
          "-q",
          "--detach",
          tree,
          `checkpoint/${TAGS[lesson - 1]}`,
        ]).code,
      ).toBe(0);
      const before = readdirSync(join(tree, "checks")).some((file) =>
        file.startsWith(`${number}-`),
      );
      expect(before).toBe(false);
      expect(
        run(tree, [
          "git",
          "checkout",
          run(ROOT, ["git", "rev-parse", "HEAD"]).text.trim(),
          "--",
          "checks",
          "finished",
        ]).code,
      ).toBe(0);
      expect(existsSync(join(tree, "checks", `${TAGS[lesson]}.ts`))).toBe(true);
    });
  }
});
