// The holdout proof harness, run on a tiny fixture repo (fixtures/holdout-proof/repo):
// FIX-1 has a holdout and a working patch, FIX-2 has no patch,
// and FIX-3 has a patch that fixes nothing.
// The fixture's holdout tests are stored as .txt so the root bun test never runs them.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "../../scripts/structure";

let repo = "";

function git(args: string[]): void {
  const identity = ["-c", "user.email=proof@example.com", "-c", "user.name=proof"];
  const result = Bun.spawnSync(["git", ...identity, ...args], { cwd: repo });
  if (result.exitCode !== 0) throw new Error(result.stderr.toString());
}

function prove(args: string[]): { code: number; lines: string[] } {
  const command = ["bun", "scripts/holdout-proof.ts", ...args];
  const result = Bun.spawnSync(command, { cwd: repo, stdout: "pipe", stderr: "pipe" });
  const lines = result.stdout.toString().trim().split("\n");
  return { code: result.exitCode ?? 1, lines };
}

// Copy the real runner scripts in, so the fixture repo grades itself the way this repo does.
const COPIED = [
  "scripts/holdout.ts",
  "scripts/structure.ts",
  "scripts/holdout-proof.ts",
  "scripts/tree-copy.ts",
];
const COPIED_HOLDOUT = ["holdout/lib.ts", "holdout/bunfig.toml"];

beforeAll(() => {
  repo = mkdtempSync(join(tmpdir(), "holdout-proof-fixture-"));
  cpSync(join(ROOT, "fixtures", "holdout-proof", "repo"), repo, { recursive: true });
  mkdirSync(join(repo, "scripts"));
  for (const file of [...COPIED, ...COPIED_HOLDOUT]) cpSync(join(ROOT, file), join(repo, file));
  for (const id of readdirSync(join(repo, "holdout")).filter((name) => name.startsWith("FIX-"))) {
    const folder = join(repo, "holdout", id);
    renameSync(join(folder, "sum.test.ts.txt"), join(folder, "sum.test.ts"));
  }
  git(["init", "-q"]);
  git(["add", "."]);
  git(["commit", "-qm", "start"]);
});

afterAll(() => rmSync(repo, { recursive: true, force: true }));

describe("holdout proof", () => {
  test("every ticket gets a line, and any miss fails the run", () => {
    const run = prove([]);
    expect(run.lines).toEqual([
      "PROOF FIX-1 fails-before=yes passes-after=yes",
      "PROOF FIX-2 fails-before=yes passes-after=no  (no finished/reference/FIX-2.patch)",
      "PROOF FIX-3 fails-before=yes passes-after=no",
      "holdout-proof: 1/3 tickets proven on HEAD",
    ]);
    expect(run.code).toBe(1);
  });

  test("a named ticket that holds passes, on the start tag when it exists", () => {
    git(["tag", "checkpoint/00-start"]);
    const run = prove(["FIX-1"]);
    expect(run.lines).toEqual([
      "PROOF FIX-1 fails-before=yes passes-after=yes",
      "holdout-proof: 1/1 tickets proven on checkpoint/00-start",
    ]);
    expect(run.code).toBe(0);
  });

  test("a holdout that already passes on the base is caught", () => {
    git(["apply", "finished/reference/FIX-1.patch"]);
    git(["commit", "-qam", "fixed already"]);
    const run = prove(["--base", "HEAD", "FIX-1"]);
    expect(run.lines[0]).toStartWith("PROOF FIX-1 fails-before=no passes-after=no");
    expect(run.code).toBe(1);
  });
});
