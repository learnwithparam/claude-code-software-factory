// ILI-113: routes.ts uses Hono's typed routes, so its types follow the real app.
import type { Database } from "bun:sqlite";
import { afterAll, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { load, pathIn, ROOT } from "../lib";

const ALLOWED = ["package.json", "bun.lock", "services/api/src/routes.ts"];

const scratch = mkdtempSync(join(tmpdir(), "ili-113-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

// A small file that uses the client the way a script would. It only compiles when the
// client's types come from the real routes: list issues, save with a version, comment.
const PROBE = `
import { apiClient } from "${pathIn("services/api/src/routes.ts")}";

export async function probe() {
  const client = apiClient("http://localhost:3000", "demo-alice");
  const listed = await client.api.issues.$get({ query: {} });
  const issues = await listed.json();
  const firstKey: string = Array.isArray(issues) ? (issues[0]?.key ?? "") : "";
  const saved = await client.api.issues[":id"].$patch({
    param: { id: firstKey },
    json: { version: 1, priority: "high" },
  });
  const comment = await client.api.issues[":id"].comments.$post({
    param: { id: firstKey },
    json: { body: "typed" },
  });
  // @ts-expect-error a save needs the version it was based on
  await client.api.issues[":id"].$patch({ param: { id: firstKey }, json: { priority: "high" } });
  return { saved: saved.status, comment: comment.status };
}
`;

function run(command: string[], cwd: string) {
  const result = Bun.spawnSync(command, { cwd, env: { ...process.env, CI: "1" } });
  return { code: result.exitCode, output: `${result.stdout}${result.stderr}` };
}

test("AC-4: routes.ts uses Hono's typed route helpers, not a hand-written route list", () => {
  const text = readFileSync(pathIn("services/api/src/routes.ts"), "utf8");
  const handWritten = /"(GET|POST|PATCH|DELETE) \/api\//.test(text);
  expect(handWritten, "routes.ts still holds hand-written route types").toBe(false);
  expect(text.includes("hono/client"), "routes.ts does not use hc from hono/client").toBe(true);
});

test("AC-4: the typed client compiles against the real routes", () => {
  writeFileSync(join(scratch, "probe.ts"), PROBE);
  const tsconfig = {
    extends: pathIn("tsconfig.base.json"),
    compilerOptions: { typeRoots: [pathIn("node_modules/@types")] },
    files: ["probe.ts"],
    include: [pathIn("services/*/src/**/*.d.ts")],
  };
  writeFileSync(join(scratch, "tsconfig.json"), JSON.stringify(tsconfig));
  const check = run([pathIn("node_modules/.bin/tsc"), "--noEmit", "-p", "tsconfig.json"], scratch);
  expect(check.code, `the typed client does not match the routes:\n${check.output}`).toBe(0);
});

test("AC-4: the typed client lists issues from a running api", async () => {
  type DbModule = { openDb: () => Database; seed: (db: Database) => void };
  type AppModule = { createApp: (db: Database, options: object) => { fetch: never } };
  type Client = {
    api: { issues: { $get: (input: object) => Promise<{ json: () => Promise<unknown[]> }> } };
  };
  type RoutesModule = { apiClient: (base: string, token: string) => Client };
  const { openDb, seed } = await load<DbModule>("services/api/src/db.ts");
  const { createApp } = await load<AppModule>("services/api/src/app.ts");
  const { apiClient } = await load<RoutesModule>("services/api/src/routes.ts");
  const db = openDb();
  seed(db);
  const server = Bun.serve({ port: 0, fetch: createApp(db, { log: () => {} }).fetch });
  try {
    const client = apiClient(`http://127.0.0.1:${server.port}`, "demo-alice");
    const listed = await client.api?.issues?.$get({ query: {} }).then((answer) => answer.json());
    expect(listed?.length, "the typed client could not list issues").toBe(24);
  } finally {
    server.stop(true);
  }
});

test("AC-3: tsc reports no errors", () => {
  // A tree with project references is checked with -b, which builds each project in order.
  // A flat tree is checked with --noEmit, so the check writes no file.
  const config = readFileSync(join(ROOT, "tsconfig.json"), "utf8");
  const mode = config.includes('"references"') ? ["-b"] : ["--noEmit", "-p", "tsconfig.json"];
  const check = run([pathIn("node_modules/.bin/tsc"), ...mode], ROOT);
  expect(check.code, `tsc reports errors:\n${check.output}`).toBe(0);
});

test("AC-2: all api tests pass", () => {
  const tests = run(["bun", "test", "services/api"], ROOT);
  expect(tests.code, `api tests fail:\n${tests.output}`).toBe(0);
});

// AC-1 compares the tree under test with the commit the change started from. The tree may be
// an export with no .git, so git reads it as a work tree, with a scratch index set to the base.
const GRADER = join(import.meta.dir, "..", "..");

function changedSince(base: string): string[] {
  const index = join(scratch, "base.index");
  const git = (args: string[]) => {
    const result = Bun.spawnSync(["git", `--work-tree=${ROOT}`, ...args], {
      cwd: GRADER,
      env: { ...process.env, GIT_INDEX_FILE: index },
    });
    expect(result.exitCode, `git ${args[0]} failed:\n${result.stderr}`).toBe(0);
    return result.stdout.toString().split("\n").filter(Boolean);
  };
  git(["read-tree", base]);
  return [
    ...git(["diff", "--name-only"]),
    ...git([
      "-c",
      "core.excludesFile=/dev/null",
      "ls-files",
      "--others",
      "--exclude=node_modules/",
      "--exclude=target/",
      "--exclude=dist/",
      "--exclude=test-results/",
      "--exclude=playwright-report/",
      "--exclude=*.sqlite",
      "--exclude=.ai-sdlc/runs/",
    ]),
  ];
}

test("AC-1: only the three allowed files change", () => {
  const base = process.env.ILINEAR_BASE ?? process.env.VERIFY_BASE ?? "";
  expect(base, "set VERIFY_BASE to the commit the change started from").not.toBe("");
  const outside = changedSince(base).filter((file) => !ALLOWED.includes(file));
  expect(outside, `files outside the lock changed: ${outside.join(", ")}`).toEqual([]);
});
