// The verify gates on small fixture repos: a bug fix that edits an old test is refused, one that
// only adds tests passes, and each way to cross an import wall fails the pull request gate.
import { expect, setDefaultTimeout, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { ROOT } from "../../scripts/structure";

// Each case runs real gates (tsc, biome, bun test) on a copy: seconds on a slow machine.
setDefaultTimeout(120_000);

const OLD_TEST =
  'import { expect, test } from "bun:test";\ntest("one", () => expect(1).toBe(1));\n';

function fixture(gates: string[]) {
  const repo = mkdtempSync(join(tmpdir(), "gates-"));
  const put = (path: string, text: string) => {
    mkdirSync(dirname(join(repo, path)), { recursive: true });
    writeFileSync(join(repo, path), text);
  };
  const git = (...args: string[]) =>
    Bun.spawnSync(["git", "-c", "user.email=t@example.com", "-c", "user.name=t", ...args], {
      cwd: repo,
      stdout: "pipe",
    });
  put(".ai-sdlc/governance.json", readFileSync(join(ROOT, ".ai-sdlc/governance.json"), "utf8"));
  put(
    ".ai-sdlc/gates.json",
    JSON.stringify({ types: { bug: { script: "verify/bug.sh", gates } } }),
  );
  put("services/api/package.json", JSON.stringify({ name: "@ilinear/api" }));
  put("services/api/src/secrets.ts", 'export const secret = "s";\n');
  put("services/api/tests/one.test.ts", OLD_TEST);
  git("init", "-q");
  git("add", ".");
  git("commit", "-qm", "start");
  const base = git("rev-parse", "HEAD").stdout.toString().trim();
  const verify = () => {
    const ran = Bun.spawnSync(["bun", join(ROOT, "verify/gates.ts"), "bug", "ILI-1"], {
      cwd: repo,
      stdout: "pipe",
      env: { ...process.env, VERIFY_ROOT: repo, VERIFY_BASE: base },
    });
    return { code: ran.exitCode, output: ran.stdout.toString() };
  };
  return { put, verify, remove: (path: string) => rmSync(join(repo, path)) };
}

test("a bug fix that edits an old test is refused", () => {
  const repo = fixture(["test-lock"]);
  repo.put("services/api/tests/one.test.ts", OLD_TEST.replace("toBe(1)", "toBe(2)"));
  const result = repo.verify();
  expect(result.code).toBe(1);
  expect(result.output).toContain("tests changed: services/api/tests/one.test.ts");
  expect(result.output).toContain("SDLC_GATES status=RED type=bug failed=test-lock");
});

test("a bug fix that deletes an old test is refused", () => {
  const repo = fixture(["test-lock"]);
  repo.remove("services/api/tests/one.test.ts");
  expect(repo.verify().output).toContain("failed=test-lock");
});

test("a bug fix that renames an old test and weakens it is refused", () => {
  const repo = fixture(["test-lock"]);
  repo.remove("services/api/tests/one.test.ts");
  repo.put("services/api/tests/renamed.test.ts", OLD_TEST.replace("toBe(1)", "toBe(2)"));
  expect(repo.verify().output).toContain("tests changed: services/api/tests/one.test.ts");
});

test("a bug fix that edits its own ticket file is refused", () => {
  const repo = fixture(["test-lock"]);
  repo.put("backlog/ILI-1.md", "---\ntype: feature\n---\n");
  expect(repo.verify().output).toContain("backlog/ILI-1.md changed");
});

test("a bug fix that only adds a test passes the lock", () => {
  const repo = fixture(["test-lock"]);
  repo.put("services/api/tests/one.test.ts", `${OLD_TEST}test("two", () => expect(2).toBe(2));\n`);
  repo.put("services/api/tests/two.test.ts", OLD_TEST);
  const result = repo.verify();
  expect(result.output).toContain("SDLC_GATES status=GREEN type=bug failed=");
  expect(result.code).toBe(0);
});

const CROSSINGS: [string, string, string][] = [
  [
    "a plain import",
    "apps/web/src/a.ts",
    'import { secret } from "../../../services/api/src/secrets";\nexport const plain = secret;\n',
  ],
  [
    "a dynamic import",
    "apps/web/src/b.ts",
    'export const load = () => import("../../../services/api/src/secrets");\n',
  ],
  [
    "an alias",
    "apps/web/src/c.ts",
    'import { secret } from "@ilinear/api/src/secrets";\nexport const aliased = secret;\n',
  ],
  [
    "a re-export in a package",
    "packages/x/src/d.ts",
    'export { secret } from "../../../services/api/src/secrets";\n',
  ],
];

for (const [kind, path, code] of CROSSINGS) {
  test(`${kind} across an import wall fails the pull request gate`, () => {
    const repo = fixture(["pr-gate"]);
    repo.put(path, code);
    const result = repo.verify();
    expect(result.output).toContain("never imports services/");
    expect(result.output).toContain("SDLC_GATES status=RED type=bug failed=pr-gate");
  });
}

// Project references are the second wall: tsc refuses a web file that reaches into the api,
// even when governance.json names no import rule at all.
test("with no import rule, project references still stop web importing the api", () => {
  const repo = fixture(["pr-gate"]);
  const governance = JSON.parse(readFileSync(join(ROOT, ".ai-sdlc/governance.json"), "utf8"));
  repo.put(".ai-sdlc/governance.json", JSON.stringify({ ...governance, boundaryRules: [] }));
  const project = (references: string[]) =>
    JSON.stringify({
      extends: "../../tsconfig.base.json",
      compilerOptions: { composite: true, noEmit: false, emitDeclarationOnly: true, outDir: "out" },
      include: ["src"],
      references: references.map((path) => ({ path })),
    });
  repo.put("tsconfig.base.json", JSON.stringify({ compilerOptions: { strict: true, types: [] } }));
  repo.put("tsconfig.json", JSON.stringify({ files: [], references: [{ path: "./apps/web" }] }));
  repo.put("services/api/tsconfig.json", project([]));
  repo.put("apps/web/tsconfig.json", project([]));
  repo.put(
    "apps/web/src/a.ts",
    'import { secret } from "../../../services/api/src/secrets";\nexport const leaked = secret;\n',
  );
  const result = repo.verify();
  expect(result.output).toContain("TS6307");
  expect(result.output).toContain("SDLC_GATES status=RED type=bug failed=pr-gate");
});

test("a gate gates.json names but no code runs is RED, never skipped", () => {
  const repo = fixture(["vibes"]);
  expect(repo.verify().output).toContain("failed=vibes");
});

test("a planted lint error in a changed file fails the pull request gate", () => {
  const repo = fixture(["pr-gate"]);
  repo.put("apps/web/src/e.ts", "export function stop() {\n  debugger;\n}\n");
  const result = repo.verify();
  expect(result.output).toContain("A debugger statement pauses the program");
  expect(result.output).toContain("SDLC_GATES status=RED type=bug failed=pr-gate");
});
