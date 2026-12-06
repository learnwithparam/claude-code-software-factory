// bun factory/check-pr-body.ts <run folder> [--root <repo>]
// Fails when an acceptance line has no passing test listed, or when the hotspot list disagrees
// with what risk says about the changed files. The runner calls the same check before a draft PR.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { loadGovernance, parseTicket, readJsonFile } from "./config";
import { type BodyCheck, prBodyProblems } from "./pr-body";
import type { Parsed } from "./schema";
import type { Evidence } from "./verify";

// Reads what the check needs from a run folder and the repo's governance.
export function loadBodyCheck(runDir: string, root: string): Parsed<BodyCheck & { body: string }> {
  for (const file of ["pr-body.md", "evidence.json", "ticket.md"]) {
    if (!existsSync(join(runDir, file))) return { ok: false, why: `no ${file} in ${runDir}` };
  }
  const governance = loadGovernance(root);
  if (!governance.ok) return governance;
  const ticket = parseTicket(readFileSync(join(runDir, "ticket.md"), "utf8"));
  const evidence = readJsonFile(join(runDir, "evidence.json")) as Evidence;
  const body = readFileSync(join(runDir, "pr-body.md"), "utf8");
  return { ok: true, value: { body, acs: ticket.acs, evidence, governance: governance.value } };
}

export function checkRunFolder(runDir: string, root: string): string[] {
  const loaded = loadBodyCheck(runDir, root);
  if (!loaded.ok) return [loaded.why];
  return prBodyProblems(loaded.value.body, loaded.value);
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const runDir = args.find(
    (argument, index) => !argument.startsWith("--") && args[index - 1] !== "--root",
  );
  const rootIndex = args.indexOf("--root");
  const root = rootIndex === -1 ? process.cwd() : (args[rootIndex + 1] ?? process.cwd());
  if (!runDir) {
    console.error(
      "Give a run folder, for example: bun factory/check-pr-body.ts .ai-sdlc/runs/ILI-107",
    );
    process.exit(2);
  }
  const problems = checkRunFolder(runDir, root);
  for (const problem of problems) console.log(`FAIL ${problem}`);
  if (problems.length > 0) process.exit(1);
  console.log("PASS pr-body.md: every acceptance line has a passing test; hotspots match risk");
}
