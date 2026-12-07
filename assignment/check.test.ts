// assignment/check.ts against the sample repo, the empty template, and broken copies.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { checkAssignment } from "./check";
import { makeSample } from "./sample/make";

let sample = "";
beforeAll(async () => {
  sample = await makeSample();
});
afterAll(() => rmSync(sample, { recursive: true, force: true }));

const evidencePath = () => join(sample, ".ai-sdlc/runs/ILI-900/evidence.json");

function withEvidence(change: (evidence: Record<string, unknown>) => void): string {
  const original = readFileSync(evidencePath(), "utf8");
  const evidence = JSON.parse(original);
  change(evidence);
  writeFileSync(evidencePath(), JSON.stringify(evidence));
  const line = checkAssignment(sample).line;
  writeFileSync(evidencePath(), original);
  return line;
}

describe("assignment check", () => {
  test("the sample repo passes", () => {
    expect(checkAssignment(sample)).toEqual({
      ok: true,
      line:
        "PASS ILI-900: .ai-sdlc/workflows.json, .ai-sdlc/governance.json" +
        " and a GREEN run whose commits are real",
    });
  });

  test("the template names the first missing item", () => {
    expect(checkAssignment(join(import.meta.dir, "template"))).toEqual({
      ok: false,
      line: "FAIL no .ai-sdlc/workflows.json (copy factory/templates/workflows.json to start)",
    });
  });

  test("a made up head commit fails", () => {
    const fakeHead = "0123456789abcdef0123456789abcdef01234567";
    const line = withEvidence((evidence) => {
      evidence.head = fakeHead;
    });
    expect(line).toBe(
      `FAIL evidence.json names commit ${fakeHead}, which is not in this repo's git history`,
    );
  });

  test("a RED run fails", () => {
    const line = withEvidence((evidence) => {
      evidence.status = "RED";
      evidence.failed = "holdout";
    });
    expect(line).toBe("FAIL evidence.json for ILI-900 is RED, not GREEN (gate holdout)");
  });

  test("a changed file list that git does not show fails", () => {
    const line = withEvidence((evidence) => {
      evidence.files = ["apps/web/src/feature.ts"];
    });
    expect(line).toBe(
      "FAIL evidence.json lists files apps/web/src/feature.ts," +
        " but git shows apps/web/src/feature.ts, src/feature.txt",
    );
  });

  test("a missing run file is named", () => {
    const audit = join(sample, ".ai-sdlc/runs/ILI-900/audit.jsonl");
    rmSync(audit);
    const line = checkAssignment(sample).line;
    writeFileSync(audit, "");
    expect(line).toBe("FAIL no .ai-sdlc/runs/ILI-900/audit.jsonl");
  });
  test("a change.diff that differs from the real diff fails", () => {
    const diffPath = join(sample, ".ai-sdlc/runs/ILI-900/change.diff");
    const original = readFileSync(diffPath, "utf8");
    writeFileSync(diffPath, original.replace(/^\+(?!\+\+).*$/m, "+a line nobody committed"));
    const line = checkAssignment(sample).line;
    writeFileSync(diffPath, original);
    expect(line).toStartWith("FAIL change.diff does not match git diff");
  });
});
