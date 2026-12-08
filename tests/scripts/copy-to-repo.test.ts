// The 08 page says: copy these folders into your own repo and edit only governance.json.
// This test does exactly that in a new git repo, then runs the guard and a verify script there.
import { expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { ROOT } from "../../scripts/structure";

// The copy set the 08 page lists. A test below keeps the page and this list the same.
export const COPY_SET = [".ai-sdlc", ".claude", "verify", "factory", "bin", "config"];
const HOOKS = ["guard.ts", "hidden.ts", "secret-shapes.ts", "stop-gate.ts"];

function git(dir: string, ...args: string[]) {
  const result = Bun.spawnSync(["git", ...args], { cwd: dir, stderr: "pipe" });
  if (result.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${result.stderr}`);
}

function newRepo(): string {
  const repo = mkdtempSync(join(tmpdir(), "copy-to-repo-"));
  git(repo, "init", "-q");
  git(repo, "config", "user.email", "learner@example.com");
  git(repo, "config", "user.name", "Learner");
  mkdirSync(join(repo, "src"));
  writeFileSync(join(repo, "src", "a.ts"), "export const answer = 42;\n");
  const testText = 'import { expect, test } from "bun:test";\nimport { answer } from "./a";\n';
  writeFileSync(
    join(repo, "src", "a.test.ts"),
    `${testText}test("a", () => expect(answer).toBe(42));\n`,
  );
  for (const folder of COPY_SET) {
    // Match below the folder only, so a clone that lives under a "runs" folder still copies.
    const skip = (path: string) =>
      !/(^|[/\\])(runs|replays|worktrees)([/\\]|$)/.test(relative(ROOT, path));
    cpSync(join(ROOT, folder), join(repo, folder), { recursive: true, filter: skip });
  }
  // The one edit: this repo's code lives in src/, so the tiers name src/.
  const file = join(repo, ".ai-sdlc", "governance.json");
  const governance = JSON.parse(readFileSync(file, "utf8"));
  governance.boundaryRules = [];
  governance.tiers = [{ tier: "medium", paths: ["src/**"] }];
  writeFileSync(file, `${JSON.stringify(governance, null, 2)}\n`);
  git(repo, "add", "-A");
  git(repo, "commit", "-q", "-m", "start");
  return repo;
}

// The new repo has no node_modules of its own: it borrows this repo's, as a learner's
// repo would after "bun add zod".
const env = (repo: string) => ({
  ...process.env,
  CLAUDE_PROJECT_DIR: repo,
  FACTORY_RUN_DIR: repo,
  NODE_PATH: join(ROOT, "node_modules"),
});

test("the factory works in a new repo with only governance edited", () => {
  const repo = newRepo();
  const call = { tool_name: "Bash", tool_input: { command: "cat .env" }, cwd: repo };
  const guard = Bun.spawnSync(["bun", join(repo, ".claude", "hooks", "guard.ts")], {
    cwd: repo,
    stdin: new TextEncoder().encode(JSON.stringify(call)),
    stderr: "pipe",
    env: env(repo),
  });
  expect(guard.stderr.toString()).toContain("secret-file");
  expect(guard.exitCode).toBe(2);

  const verify = Bun.spawnSync(["bash", "verify/bug.sh", "ILI-1"], {
    cwd: repo,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...env(repo), VERIFY_BASE: "HEAD" },
  });
  expect(`${verify.stdout}${verify.stderr}`).toContain("SDLC_GATES");

  for (const hook of HOOKS) {
    const copied = readFileSync(join(repo, ".claude", "hooks", hook), "utf8");
    expect(copied).toBe(readFileSync(join(ROOT, ".claude", "hooks", hook), "utf8"));
  }
}, 120_000);

test("the 08 page lists the same copy set this test copies", () => {
  const page = readFileSync(join(ROOT, "docs", "learner", "08-capstone.md"), "utf8");
  for (const folder of COPY_SET) expect(page).toContain(`\`${folder}/\``);
});
