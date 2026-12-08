// The judge is advice. Tests read saved output only; nothing here calls claude.
import { describe, expect, test } from "bun:test";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { askJudge, judgeArguments, readVerdict, webDiff } from "../judge";
import { runTicket } from "../run";
import { makeRepo, options, removeRepo, runFolder, scriptedExecutor } from "./fixture";

describe("judge", () => {
  test("reads the structured verdict from saved output", () => {
    const saved = JSON.stringify({
      type: "result",
      structured_output: { score: 7, reasons: ["The empty state is missing."] },
    });
    expect(readVerdict(saved)).toEqual({
      ok: true,
      verdict: { score: 7, reasons: ["The empty state is missing."] },
    });
  });

  test("broken output is named plainly", () => {
    expect(readVerdict("not json")).toEqual({
      ok: false,
      why: "the saved judge output is not JSON",
    });
    expect(readVerdict('{"structured_output":{"score":3}}')).toEqual({
      ok: false,
      why: "the saved judge output has no score and reasons",
    });
  });

  test("asks a small model for JSON that fits the schema", () => {
    const argv = judgeArguments("spec", "page");
    expect(argv.slice(0, 4)).toEqual(["claude", "-p", "--model", "haiku"]);
    expect(argv).toContain("--json-schema");
  });

  test("--replay prints the score as advice", () => {
    const folder = mkdtempSync(join(tmpdir(), "factory-judge-"));
    const file = join(folder, "judge.json");
    writeFileSync(file, JSON.stringify({ structured_output: { score: 8, reasons: ["Clear."] } }));
    const script = join(import.meta.dir, "..", "judge.ts");
    const ran = Bun.spawnSync(["bun", script, "--replay", file]);
    rmSync(folder, { recursive: true, force: true });
    expect(ran.stdout.toString()).toBe("judge (advice only, never a gate): 8/10\n  - Clear.\n");
    expect(ran.exitCode).toBe(0);
  });
});

const SAVED = JSON.stringify({
  type: "result",
  structured_output: { score: 6, reasons: ["The button has no label for a screen reader."] },
});

describe("the judge in the pr stage", () => {
  test("webDiff keeps only the apps/web files of a diff", () => {
    const diff = [
      "diff --git a/apps/web/src/a.ts b/apps/web/src/a.ts\n+web\n",
      "diff --git a/services/api/src/b.ts b/services/api/src/b.ts\n+api\n",
    ].join("");
    expect(webDiff(diff)).toBe("diff --git a/apps/web/src/a.ts b/apps/web/src/a.ts\n+web\n");
  });

  test("a web change gets judge.json and an advisory section in pr-body.md", async () => {
    const root = makeRepo();
    const asked: string[] = [];
    const judge = (_spec: string, shown: string) => {
      asked.push(shown);
      return SAVED;
    };
    const run = { ...options(root, scriptedExecutor({ builds: ["ready"] })), judge };
    const end = await runTicket({ ...run, approve: ["plan-approval" as const] });
    const body = readFileSync(join(runFolder(root), "pr-body.md"), "utf8");
    removeRepo(root);
    expect(end.state?.state).toBe("draft_pr");
    expect(asked[0]).toContain("apps/web/src/feature.ts");
    expect(asked[0]).not.toContain("src/feature.txt");
    expect(body).toContain("## UI judge (advisory)\n\nScore 6/10.");
    expect(body).toContain("- The button has no label for a screen reader.");
  });

  test("a low score never changes the outcome, and no judge means no section", async () => {
    const low = JSON.stringify({ structured_output: { score: 0, reasons: ["Wrong page."] } });
    for (const judge of [() => low, undefined]) {
      const root = makeRepo();
      const run = { ...options(root, scriptedExecutor({ builds: ["ready"] })), judge };
      const end = await runTicket({ ...run, approve: ["plan-approval" as const] });
      const body = readFileSync(join(runFolder(root), "pr-body.md"), "utf8");
      removeRepo(root);
      expect(end.state?.state).toBe("draft_pr");
      expect(body.includes("## UI judge (advisory)")).toBe(judge !== undefined);
    }
  });
});

// A live run saved a trust warning after the JSON, and the PR body said "no verdict".
test("the live judge keeps stdout only, so a warning on stderr cannot spoil the verdict", () => {
  const bin = mkdtempSync(join(tmpdir(), "judge-bin-"));
  const result = JSON.stringify({
    type: "result",
    structured_output: { score: 8, reasons: ["ok"] },
  });
  writeFileSync(join(bin, "claude"), `#!/bin/sh\necho '${result}'\necho 'a warning' >&2\n`);
  chmodSync(join(bin, "claude"), 0o755);
  const path = process.env.PATH;
  process.env.PATH = `${bin}:${path}`;
  try {
    expect(readVerdict(askJudge("spec", "diff", bin))).toEqual({
      ok: true,
      verdict: { score: 8, reasons: ["ok"] },
    });
  } finally {
    process.env.PATH = path;
    rmSync(bin, { recursive: true, force: true });
  }
});
