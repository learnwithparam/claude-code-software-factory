// Each change type's gate script, run on its real ticket: RED on the start tree, GREEN once the
// ticket's reference patch is in. It uses this repo's gate scripts and gates.json, so it grades
// them.
import { beforeAll, expect, setDefaultTimeout, test } from "bun:test";
import { cpSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "../../scripts/structure";
import { exportTree } from "../../scripts/tree-copy";

let start = "";
let base = "";

function git(...args: string[]): string {
  const ran = Bun.spawnSync(
    ["git", "-c", "user.email=t@example.com", "-c", "user.name=t", ...args],
    {
      cwd: start,
      stdout: "pipe",
      stderr: "pipe",
    },
  );
  if (ran.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${ran.stderr.toString()}`);
  return ran.stdout.toString().trim();
}

function install(frozen: boolean): void {
  const flags = frozen ? ["--frozen-lockfile"] : [];
  const ran = Bun.spawnSync(["bun", "install", ...flags], {
    cwd: start,
    stdout: "pipe",
    stderr: "pipe",
  });
  if (ran.exitCode !== 0) throw new Error(`bun install: ${ran.stderr.toString()}`);
}

// The last SDLC_GATES line the script prints.
function verify(type: string, id: string): string {
  const ran = Bun.spawnSync(["bash", join(start, "verify", `${type}.sh`), id], {
    cwd: start,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, VERIFY_BASE: base },
  });
  const lines = `${ran.stdout}${ran.stderr}`.split("\n");
  return lines.filter((line) => line.startsWith("SDLC_GATES")).at(-1) ?? "no SDLC_GATES line";
}

// Back to the start commit with a clean tree, run the gates, apply the patch, run them again.
function beforeAndAfter(type: string, id: string): string[] {
  git("checkout", "-qf", "--detach", base);
  git("clean", "-qfdx", "-e", "node_modules");
  install(true);
  const before = verify(type, id);
  git("apply", join(ROOT, "finished/reference", `${id}.patch`));
  install(false);
  git("add", "-A");
  git("commit", "-qm", id);
  return [before, verify(type, id)];
}

// An install and two gate runs per ticket take well over the default five seconds.
setDefaultTimeout(600_000);

beforeAll(() => {
  start = mkdtempSync(join(tmpdir(), "types-"));
  exportTree("checkpoint/00-start", start);
  cpSync(join(ROOT, "verify"), join(start, "verify"), { recursive: true });
  for (const file of ["gates.json", "governance.json"]) {
    cpSync(join(ROOT, ".ai-sdlc", file), join(start, ".ai-sdlc", file));
  }
  git("init", "-q");
  // The fast tests export older checkpoints, as they do in a learner's clone.
  git("fetch", "-q", "--no-tags", ROOT, "refs/tags/checkpoint/*:refs/tags/checkpoint/*");
  git("add", "-A");
  git("commit", "-qm", "start");
  base = git("rev-parse", "HEAD");
});

test("security.sh is RED on ILI-101 and GREEN with its patch", () => {
  const [before, after] = beforeAndAfter("security", "ILI-101");
  expect(before).toBe("SDLC_GATES status=RED type=security failed=holdout");
  expect(after).toBe("SDLC_GATES status=GREEN type=security failed=");
});

test("bug.sh is RED on ILI-102 and GREEN with its patch", () => {
  const [before, after] = beforeAndAfter("bug", "ILI-102");
  expect(before).toBe("SDLC_GATES status=RED type=bug failed=holdout");
  expect(after).toBe("SDLC_GATES status=GREEN type=bug failed=");
});

test("feature.sh is RED on ILI-105 and GREEN with its patch", () => {
  const [before, after] = beforeAndAfter("feature", "ILI-105");
  expect(before).toBe("SDLC_GATES status=RED type=feature failed=holdout");
  expect(after).toBe("SDLC_GATES status=GREEN type=feature failed=");
});

test("dependency.sh is RED on ILI-103 and GREEN with its patch", () => {
  const [before, after] = beforeAndAfter("dependency", "ILI-103");
  expect(before).toBe("SDLC_GATES status=RED type=dependency failed=holdout");
  expect(after).toBe("SDLC_GATES status=GREEN type=dependency failed=");
});

test("port.sh is RED on ILI-104 and GREEN with its patch", () => {
  const [before, after] = beforeAndAfter("port", "ILI-104");
  expect(before).toBe("SDLC_GATES status=RED type=port failed=holdout");
  expect(after).toBe("SDLC_GATES status=GREEN type=port failed=");
});
