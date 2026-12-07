// Step 41 grades a tree against the rules of every checkpoint it has passed.
// A copy of this tree, tagged 08, loses its reviewer agent: the step must fail and name the rule.
import { expect, test } from "bun:test";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { ROOT } from "../../scripts/structure";

const shell = (args: string[], cwd: string) =>
  Bun.spawnSync(args, { cwd, stdout: "pipe", stderr: "pipe" });

test(
  "a tree at 08 with no reviewer agent fails the grade and names the rule",
  () => {
    const copy = mkdtempSync(join(tmpdir(), "grade-tree-"));
    try {
      // Copy with node:fs, not rsync: a cloud box or a small VPS may not have rsync.
      const listed = shell(["git", "ls-files", "-co", "--exclude-standard", "-z"], ROOT);
      for (const file of listed.stdout.toString().split("\0").filter(Boolean)) {
        if (!existsSync(join(ROOT, file))) continue;
        mkdirSync(dirname(join(copy, file)), { recursive: true });
        copyFileSync(join(ROOT, file), join(copy, file));
      }
      shell(["bun", "install", "--frozen-lockfile"], copy);
      shell(["git", "init", "-q"], copy);
      shell(["git", "add", "-A"], copy);
      shell(["git", "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "tree"], copy);
      shell(["git", "tag", "checkpoint/08-capstone"], copy);
      rmSync(join(copy, ".claude/agents/reviewer.md"));
      const step = shell(["bun", "scripts/checks/41-grade-tree.ts"], copy);
      const output = step.stdout.toString();
      expect(step.exitCode).toBe(1);
      expect(output).toContain(
        "06: planner, builder and reviewer each have a name, a description and a tools line",
      );
    } finally {
      rmSync(copy, { recursive: true, force: true });
    }
  },
  { timeout: 600_000 },
);
