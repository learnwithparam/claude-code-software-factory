// Rules for the whole repo, checked on every run of bun run check.
import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { findSecret } from "../scripts/secret-shapes";
import { ROOT } from "../scripts/structure";

function trackedFiles(): string[] {
  const result = Bun.spawnSync(["git", "ls-files", "-co", "--exclude-standard"], { cwd: ROOT });
  return result.stdout.toString().split("\n").filter(Boolean);
}

describe("CI never calls a model", () => {
  const folder = join(ROOT, ".github", "workflows");
  const workflows = existsSync(folder) ? readdirSync(folder) : [];

  test("there is a check workflow", () => {
    expect(workflows).toContain("check.yml");
  });

  for (const name of workflows) {
    const text = readFileSync(join(folder, name), "utf8");
    test(`${name} has no schedule, secret or claude call`, () => {
      expect(text).not.toMatch(/schedule:/);
      expect(text).not.toMatch(/secrets\./);
      expect(text).not.toMatch(/claude-code-action|claude -p|\bclaude\b\s+--?p/);
    });
  }
});

describe("no secret shape in tracked files", () => {
  const files = trackedFiles().filter(
    (file) => !file.includes("node_modules") && !file.endsWith(".lock"),
  );

  test("no key, token or private key is committed", () => {
    const leaks = files.filter((file) => {
      const path = join(ROOT, file);
      if (!existsSync(path)) return false;
      const text = readFileSync(path, "utf8");
      return findSecret(text) !== null;
    });
    expect(leaks).toEqual([]);
  });
});

describe("tickets live only in backlog/", () => {
  const tickets = readdirSync(join(ROOT, "backlog")).filter((file) =>
    /^ILI-\d+[a-z]?\.md$/.test(file),
  );

  test("all 21 workshop tickets are there", () => {
    expect(tickets.filter((file) => /^ILI-\d+\.md$/.test(file)).length).toBe(21);
  });

  for (const file of tickets) {
    test(`${file} has id, title, type, lesson and acceptance`, () => {
      const text = readFileSync(join(ROOT, "backlog", file), "utf8");
      expect(text).toMatch(new RegExp(`^---\\nid: ${file.replace(".md", "")}\\n`));
      expect(text).toMatch(/\ntitle: .+\n/);
      expect(text).toMatch(/\ntype: (security|bug|feature|dependency|port|epic)\n/);
      expect(text).toMatch(/\nlesson: .+\n/);
      expect(text).toMatch(/\n- AC-1: /);
    });
  }
});

test("the optional label workflow waits for factory:ready", () => {
  const optional = readFileSync(join(ROOT, "assignment/optional/factory-triage.yml"), "utf8");
  expect(optional).toContain("github.event.label.name == 'factory:ready'");
  expect(optional).toContain("bin/factory run");
  expect(existsSync(join(ROOT, ".github/workflows/factory-triage.yml"))).toBe(false);
});

// A builder that runs git stash -u to test a clean tree must not take the live run folder with it.
test("a factory run folder is ignored by git, and the committed ILI-105 spec is not", () => {
  const ignored = (path: string) =>
    Bun.spawnSync(["git", "check-ignore", "-q", path], { cwd: ROOT }).exitCode === 0;
  expect(ignored(".ai-sdlc/runs/ILI-115/state.json")).toBe(true);
  expect(ignored(".ai-sdlc/runs/audit.jsonl")).toBe(true);
  expect(ignored(".ai-sdlc/runs/ILI-105/spec.md")).toBe(false);
});

describe("a build session stays fast", () => {
  // The full bun run check also runs the course's own checks and takes minutes.
  // The verify stage runs the gates after the build, so the builder runs only the fast steps.
  const builder = readFileSync(join(ROOT, ".claude/agents/builder.md"), "utf8");

  test("the builder runs lint, typecheck and its own tests, not the whole check", () => {
    expect(builder).toContain("`bun run check lint`");
    expect(builder).toContain("`bun run check typecheck`");
    expect(builder).not.toMatch(/Run `bun run check`\./);
  });
});

// Learners run this repo on a laptop, a VPS or a cloud box. A tool that a small Linux image
// lacks, such as rsync, broke a cloud run's Stop gate once.
test("no tracked script or test spawns rsync", () => {
  const code = trackedFiles().filter(
    (file) => file.endsWith(".ts") && !file.includes("node_modules"),
  );
  const users = code.filter((file) => {
    const path = join(ROOT, file);
    return existsSync(path) && /\[\s*["']rsync["']/.test(readFileSync(path, "utf8"));
  });
  expect(users).toEqual([]);
});
