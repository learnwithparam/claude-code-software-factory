// The holdout proof harness, run on a tiny fixture repo (fixtures/holdout-proof/repo):
// FIX-1 has a holdout and a working patch, FIX-2 has no patch,
// FIX-3 has a patch that fixes nothing, and FIX-4 fails only because a package will not load.
// The fixture's holdout tests are stored as .txt so the root bun test never runs them.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { unfairFailure } from "../../scripts/holdout";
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
      "PROOF FIX-1 on HEAD fails-before=yes passes-after=yes",
      "PROOF FIX-2 on HEAD fails-before=yes passes-after=no  (no finished/reference/FIX-2.patch)",
      "PROOF FIX-3 on HEAD fails-before=yes passes-after=no",
      "PROOF FIX-4 on HEAD fails-before=no passes-after=no  (a package did not load)",
      "holdout-proof: 1/4 proven, default base HEAD",
    ]);
    expect(run.code).toBe(1);
  });

  test("a named ticket that holds passes, on the start tag when it exists", () => {
    git(["tag", "checkpoint/00-start"]);
    const run = prove(["FIX-1"]);
    expect(run.lines).toEqual([
      "PROOF FIX-1 on checkpoint/00-start fails-before=yes passes-after=yes",
      "holdout-proof: 1/1 proven, default base checkpoint/00-start",
    ]);
    expect(run.code).toBe(0);
  });

  test("a holdout that already passes on the base is caught", () => {
    git(["apply", "finished/reference/FIX-1.patch"]);
    git(["commit", "-qam", "fixed already"]);
    const run = prove(["--base", "HEAD", "FIX-1"]);
    expect(run.lines[0]).toStartWith("PROOF FIX-1 on HEAD fails-before=no passes-after=no");
    expect(run.code).toBe(1);
  });
});

describe("a fair failure", () => {
  const failed = "(fail) AC-2: a stale save gets 409 [3ms]";
  test("an acceptance test that ran and failed is fair", () => {
    expect(unfairFailure(`error: want 409\n${failed}`)).toBeNull();
  });
  test("a crash, a timeout or a failure with no AC name is not", () => {
    expect(unfairFailure(`# Unhandled error between tests\n${failed}`)).toBe(
      "an error outside any test",
    );
    expect(unfairFailure(`${failed}\nerror: Test "x" timed out after 5000ms`)).toBe(
      "a test timed out",
    );
    expect(unfairFailure("(fail) sum adds [1ms]")).toBe("no acceptance test (AC-) failed");
  });
});

test("a child ticket is graded on top of its parents' patches", async () => {
  const { parentsOf } = await import("../../scripts/holdout-proof");
  expect(parentsOf("ILI-106b")).toEqual(["ILI-106a"]);
  expect(parentsOf("ILI-106c")).toEqual(["ILI-106a"]);
  expect(parentsOf("ILI-106a")).toEqual([]);
});

test("a ticket with base: starts from that ref, the rest from the default", async () => {
  const { baseOf } = await import("../../scripts/holdout-proof");
  expect(baseOf("ILI-129")).toBe("checkpoint/06-subagents");
  expect(baseOf("ILI-127")).toBeNull();
});
