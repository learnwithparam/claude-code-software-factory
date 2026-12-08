// bun verify/gates.ts <type> <ILI-id>: runs the gates that .ai-sdlc/gates.json names for one change
// type, in order, and stops at the first that fails. It ends with one line the factory reads:
// SDLC_GATES status=GREEN|RED type=<type> failed=<gate>. No model runs here: code decides done.
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadGates, loadGovernance } from "../factory/config";
import { gitText, runCommand } from "../factory/git";
import { gateSetFor } from "../factory/schema";

// VERIFY_ROOT lets the gate tests point this at a small fixture repo.
const ROOT = process.env.VERIFY_ROOT ?? join(import.meta.dir, "..");
const BIOME = join(import.meta.dir, "../node_modules/.bin/biome");
const CODE = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;
// Every name bun test picks up: .test, _test, .spec and _spec, in any code extension.
const TEST = /[._](test|spec)\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;

type Result = { pass: boolean; detail: string };

// The commit the change started from: VERIFY_BASE, else where this branch left the base branch.
// No base found means no way to know what changed: the caller turns that into RED, never a pass.
function baseCommit(baseBranch: string): string {
  if (process.env.VERIFY_BASE) return process.env.VERIFY_BASE;
  return gitText(ROOT, "merge-base", "HEAD", baseBranch);
}

// -z keeps odd file names whole: git would otherwise quote them and the name checks would miss.
const names = (...gitArgs: string[]) =>
  runCommand(["git", ...gitArgs, "-z"], ROOT)
    .output.split("\0")
    .filter(Boolean);

// Every file the change touched: committed since the base, changed in the tree, or new.
function changedFiles(base: string): string[] {
  // --no-renames: a renamed test shows as deleted, so the test lock sees it.
  const changed = names("diff", "--name-only", "--no-renames", base);
  const added = names("ls-files", "--others", "--exclude-standard");
  return [...new Set([...changed, ...added])].sort();
}

function tail(text: string, lines = 30): string {
  const all = text.trim().split("\n");
  return all.slice(-lines).join("\n");
}

const existedAt = (base: string, file: string) =>
  runCommand(["git", "cat-file", "-e", `${base}:${file}`], ROOT).code === 0;

// A bug fix may add tests. It may not change or delete a test that was already there, nor the
// ticket file its type comes from.
function testLock(base: string, files: string[], id: string): Result {
  const ticket = `backlog/${id}.md`;
  if (files.some((file) => file.toLowerCase() === ticket.toLowerCase())) {
    return { pass: false, detail: `${ticket} changed: the ticket is the human's spec` };
  }
  const touched = files.filter((file) => TEST.test(file));
  const changed = touched.filter((file) => {
    if (!existedAt(base, file)) return false;
    const diff = gitText(ROOT, "diff", "--no-renames", "--unified=0", base, "--", file);
    const lines = diff.split("\n");
    return lines.some((line) => line.startsWith("-") && !line.startsWith("---"));
  });
  if (changed.length === 0) return { pass: true, detail: `${touched.length} test files only grew` };
  return {
    pass: false,
    detail: `tests changed: ${changed.join(", ")}. Add tests, never edit old ones.`,
  };
}

function fastTests(): Result {
  // A busy machine once held a git-heavy test for 25s past the 5s default and turned a replay RED.
  const ran = runCommand(["bun", "test", "--timeout", "30000"], ROOT, { CI: "1" });
  return { pass: ran.code === 0, detail: tail(ran.output, ran.code === 0 ? 3 : 30) };
}

// Package names under a folder, so an alias such as @ilinear/api counts as that folder.
function packageNames(folder: string): string[] {
  const dir = join(ROOT, folder);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const file = join(dir, name, "package.json");
    if (!existsSync(file)) return [];
    const manifest = JSON.parse(readFileSync(file, "utf8")) as { name?: string };
    return manifest.name ? [manifest.name] : [];
  });
}

// The import walls from governance.json, checked by Biome on the files this change touched.
// Biome sees a plain import, a dynamic import(), a re-export and an alias.
function boundaries(files: string[]): Result {
  const governance = loadGovernance(ROOT);
  if (!governance.ok) return { pass: false, detail: governance.why };
  const broken: string[] = [];
  for (const rule of governance.value.boundaryRules) {
    const inside = files.filter(
      (file) => file.startsWith(rule.from) && CODE.test(file) && existsSync(join(ROOT, file)),
    );
    if (inside.length === 0) continue;
    const aliases = packageNames(rule.denyImport).flatMap((name) => [name, `${name}/**`]);
    const message = `${rule.from} never imports ${rule.denyImport} (governance.json boundaryRules)`;
    const options = { patterns: [{ group: [`**/${rule.denyImport}**`, ...aliases], message }] };
    const config = mkdtempSync(join(tmpdir(), "boundary-"));
    const rules = { style: { noRestrictedImports: { level: "error", options } } };
    writeFileSync(join(config, "biome.json"), JSON.stringify({ linter: { rules } }));
    const ran = runCommand(
      [BIOME, "lint", `--config-path=${config}`, "--only=style/noRestrictedImports", ...inside],
      ROOT,
    );
    rmSync(config, { recursive: true, force: true });
    if (ran.code !== 0) broken.push(tail(ran.output, 20));
  }
  if (broken.length === 0) return { pass: true, detail: "no import crosses a wall" };
  return { pass: false, detail: broken.join("\n") };
}

// The pull request gate: the import walls, then Biome on the changed files, then the types.
function prGate(files: string[]): Result {
  const walls = boundaries(files);
  if (!walls.pass) return walls;
  const linted = files.filter((file) => CODE.test(file) && existsSync(join(ROOT, file)));
  if (linted.length > 0) {
    const lint = runCommand([BIOME, "check", "--no-errors-on-unmatched", ...linted], ROOT);
    if (lint.code !== 0) return { pass: false, detail: tail(lint.output) };
  }
  // tsc itself, not a package.json script the change could have edited.
  const types = runCommand([join(import.meta.dir, "../node_modules/.bin/tsc"), "-b"], ROOT);
  if (types.code !== 0) return { pass: false, detail: tail(types.output) };
  return { pass: true, detail: `${linted.length} changed files lint clean, types check` };
}

function holdout(id: string): Result {
  const ran = runCommand(
    ["bun", join(import.meta.dir, "../scripts/holdout.ts"), id, "--root", ROOT],
    ROOT,
  );
  // Only the last line comes back: the hidden test names stay hidden from the agent.
  return { pass: ran.code === 0, detail: tail(ran.output, 1) };
}

// Runs each gate in order and returns the name of the first that fails, or "" when all pass.
function firstFailure(gates: string[], base: string, id: string): string {
  const files = changedFiles(base);
  const run: Record<string, () => Result> = {
    "test-lock": () => testLock(base, files, id),
    "fast-tests": fastTests,
    "pr-gate": () => prGate(files),
    holdout: () => holdout(id),
  };
  for (const gate of gates) {
    const check = run[gate];
    const result = check ? check() : { pass: false, detail: `no gate called ${gate}` };
    console.log(`GATE ${gate} ${result.pass ? "PASS" : "FAIL"}: ${result.detail}`);
    if (!result.pass) return gate;
  }
  return "";
}

function main(): number {
  const [type, id] = process.argv.slice(2);
  if (!type || !id) {
    console.error("Usage: bun verify/gates.ts <type> <ILI-id>");
    return 2;
  }
  const finish = (status: "GREEN" | "RED", failed = "") => {
    console.log(`SDLC_GATES status=${status} type=${type} failed=${failed}`);
    return status === "GREEN" ? 0 : 1;
  };
  const gates = loadGates(ROOT);
  if (!gates.ok) {
    console.log(gates.why);
    return finish("RED", "gates.json");
  }
  const entry = gateSetFor(gates.value, type);
  if (!entry) {
    console.log(`gates.json has no "${type}" type`);
    return finish("RED", "gates.json");
  }
  const governance = loadGovernance(ROOT);
  const base = baseCommit(governance.ok ? governance.value.baseBranch : "main");
  if (!base) {
    console.log("no base commit: set VERIFY_BASE or fetch the base branch");
    return finish("RED", "base");
  }
  const failed = firstFailure(entry.gates, base, id);
  return failed ? finish("RED", failed) : finish("GREEN");
}

process.exit(main());
