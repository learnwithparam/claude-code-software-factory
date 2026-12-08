// bun run holdout <ILI-id> [--root <dir>]
// Runs the hidden tests for one ticket, outside the agent. The agent never reads holdout/:
// the hooks block it, and this script is the only way they run.
// Prints one line: HOLDOUT <id> status=PASS|FAIL, and exits 0 on PASS.
import { existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { ROOT } from "./structure";

// A hidden test counts as failing only for the reason it names: an acceptance test (AC-) that
// ran and failed. A crash between tests, a timeout or a package that will not load is the wrong
// reason. Returns null for a fair failure, else why it is not one.
export function unfairFailure(output: string): string | null {
  if (/Cannot find (module|package) ['"](?![./])/.test(output)) return "a package did not load";
  if (/Unhandled error (between|in) tests?/i.test(output)) return "an error outside any test";
  if (/timed out after \d+ ?ms/i.test(output)) return "a test timed out";
  if (!/^\(fail\) AC-/m.test(output)) return "no acceptance test (AC-) failed";
  return null;
}

// The commit a change started from, for tests that compare against it (ILI-113 AC-1).
// VERIFY_BASE wins; else checkpoint/00-start, the tree every ticket is written against.
export function baseCommit(): string {
  const named = process.env.ILINEAR_BASE ?? process.env.VERIFY_BASE;
  if (named) return named;
  const tag = Bun.spawnSync(
    ["git", "rev-parse", "--verify", "--quiet", "checkpoint/00-start^{commit}"],
    {
      cwd: ROOT,
    },
  );
  return tag.exitCode === 0 ? tag.stdout.toString().trim() : "";
}

type Ran = { pass: boolean; output: string };

// Plain hidden tests run under bun test. Only the *.test.ts files are named, so a browser spec
// in the same folder is never loaded by bun.
function runBunTests(id: string, files: string[], env: Record<string, string>): Ran {
  if (files.length === 0) return { pass: true, output: "" };
  const run = Bun.spawnSync(["bun", "test", ...files.map((file) => `./${id}/${file}`)], {
    cwd: join(ROOT, "holdout"),
    stdout: "pipe",
    stderr: "pipe",
    env,
  });
  return { pass: run.exitCode === 0, output: `${run.stdout.toString()}${run.stderr.toString()}` };
}

type Spec = { title: string; tests: { projectName: string; status: string }[] };
type Suite = { specs?: Spec[]; suites?: Suite[] };

function specLines(suite: Suite): string[] {
  const own = (suite.specs ?? []).flatMap((spec) =>
    spec.tests.map((one) => {
      const mark = one.status === "expected" ? "(pass)" : "(fail)";
      return `${mark} ${spec.title} [${one.projectName}]`;
    }),
  );
  return [...own, ...(suite.suites ?? []).flatMap(specLines)];
}

// Hidden browser tests (*.spec.ts) run under Playwright on the tree under test. The results
// are printed in bun's (pass) and (fail) form, so one fairness check reads both kinds.
function runBrowserSpecs(id: string, env: Record<string, string>): Ran {
  const config = join(ROOT, "scripts", "holdout-browser.config.ts");
  const run = Bun.spawnSync(["bunx", "playwright", "test", "-c", config, "--reporter=json"], {
    cwd: ROOT,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...env, HOLDOUT_ID: id },
  });
  const printed = run.stdout.toString();
  let report: Suite & { errors?: { message?: string }[] };
  try {
    report = JSON.parse(printed);
  } catch {
    return { pass: false, output: `${printed}${run.stderr.toString()}` };
  }
  const lines = specLines(report);
  const errors = (report.errors ?? []).map((error) => `Unhandled error in tests: ${error.message}`);
  return { pass: run.exitCode === 0, output: [...lines, ...errors].join("\n") };
}

export function runHoldout(id: string, root = ROOT): Ran {
  const folder = join(ROOT, "holdout", id);
  if (!existsSync(folder)) return { pass: false, output: `no holdout folder holdout/${id}` };
  const env = {
    ...process.env,
    ILINEAR_ROOT: resolve(root),
    ILINEAR_BASE: baseCommit(),
    CI: "1",
  } as Record<string, string>;
  const files = readdirSync(folder);
  const tests = runBunTests(
    id,
    files.filter((file) => file.endsWith(".test.ts")),
    env,
  );
  if (!files.some((file) => file.endsWith(".spec.ts"))) return tests;
  const browser = runBrowserSpecs(id, env);
  return { pass: tests.pass && browser.pass, output: `${tests.output}\n${browser.output}` };
}

if (import.meta.main) {
  const id = process.argv[2];
  const rootFlag = process.argv.indexOf("--root");
  const root = rootFlag > 0 ? process.argv[rootFlag + 1] : ROOT;
  if (!id) {
    console.error("Name a ticket, for example: bun run holdout ILI-102");
    process.exit(2);
  }
  const result = runHoldout(id, root);
  if (!result.pass || process.argv.includes("--verbose")) console.log(result.output.trim());
  console.log(`HOLDOUT ${id} status=${result.pass ? "PASS" : "FAIL"}`);
  process.exit(result.pass ? 0 : 1);
}
