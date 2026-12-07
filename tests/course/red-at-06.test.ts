// The 07 page says the gates turn RED when the sync worker goes back to its 06 code.
// This runs the page's own three lines in a fresh clone at the 07 tag.
import { expect, setDefaultTimeout, test } from "bun:test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "../../scripts/structure";

// The lines between the markers in the page's "Prove it" section.
function pageLines(): string[] {
  const page = readFileSync(join(ROOT, "docs/learner/07-gates.md"), "utf8");
  const start = page.indexOf(
    "```bash\ngit checkout checkpoint/06-subagents -- services/sync-worker",
  );
  if (start < 0) throw new Error("the 07 page has no RED-at-06 block");
  const body = page.slice(start + "```bash\n".length);
  const block = body.slice(0, body.indexOf("```"));
  return block.trim().split("\n");
}

function run(command: string, cwd: string) {
  const ran = Bun.spawnSync(["bash", "-c", command], { cwd, stdout: "pipe", stderr: "pipe" });
  return { code: ran.exitCode, output: ran.stdout.toString() + ran.stderr.toString() };
}

// A fresh clone and install take well over the default five seconds.
setDefaultTimeout(600_000);

test("the RED at 06 lines on the 07 page give status=RED failed=fast-tests", () => {
  const lines = pageLines();
  expect(lines).toHaveLength(3);
  const clone = mkdtempSync(join(tmpdir(), "red-at-06-"));
  const cloned = run(`git clone -q '${ROOT}' . && git checkout -q checkpoint/07-gates`, clone);
  expect(cloned.code).toBe(0);
  expect(run("bun install --frozen-lockfile", clone).code).toBe(0);
  const outputs = lines.map((line) => run(line, clone));
  const verify = outputs[1];
  expect(verify.output).toContain(
    "two workers draining one outbox deliver each event exactly once",
  );
  expect(verify.output).toContain("SDLC_GATES status=RED type=bug failed=fast-tests");
  expect(outputs[2].code).toBe(0);
  expect(run("git status --porcelain", clone).output.trim()).toBe("");
});
