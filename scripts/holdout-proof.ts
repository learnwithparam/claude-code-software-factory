// bun scripts/holdout-proof.ts [--base <git ref>] [ID...]
// Proves each hidden test is honest: it fails on the start tree and passes once the reference
// fix is applied. For every finished/reference/<ID>.patch (or the IDs you name):
// 1. export the base tree with git archive into a temp folder (base: checkpoint/00-start
//    when that tag exists, else HEAD), and link every node_modules folder into it;
// 2. run bun scripts/holdout.ts <ID> --root <temp>: it must FAIL on an AC- test, not a crash;
//    A ticket with blocked_by in its backlog file gets its parents' patches applied first, so it
//    is graded on the tree it really starts from. A ticket with base: in its backlog file starts
//    from that ref instead, such as a checkpoint tag that holds work recorded in a lesson.
// 3. git apply the patch there, run the holdout again: it must PASS.
// A ticket with a holdout folder but no patch is a miss, and so is a patch with no holdout.
// Prints PROOF <ID> fails-before=yes|no passes-after=yes|no per ticket, then a summary.
// Exit 1 on any miss.
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { unfairFailure } from "./holdout";
import { ROOT } from "./structure";
import { exportTree as copyTree } from "./tree-copy";

const START_TAG = "checkpoint/00-start";
const PATCHES = join(ROOT, "finished", "reference");
const HOLDOUTS = join(ROOT, "holdout");
const BACKLOG = join(ROOT, "backlog");

// The tickets that must land before this one, from blocked_by in its backlog file, oldest first.
export function parentsOf(id: string): string[] {
  const file = join(BACKLOG, `${id}.md`);
  if (!existsSync(file)) return [];
  const found = /^blocked_by:\s*(.+)$/m.exec(readFileSync(file, "utf8"));
  if (!found) return [];
  const parents = found[1]
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
  return [...new Set(parents.flatMap((parent) => [...parentsOf(parent), parent]))];
}

// The ref a ticket starts from when it is not checkpoint/00-start, from base: in its backlog file.
export function baseOf(id: string): string | null {
  const file = join(BACKLOG, `${id}.md`);
  if (!existsSync(file)) return null;
  const found = /^base:\s*(\S+)\s*$/m.exec(readFileSync(file, "utf8"));
  return found ? found[1] : null;
}

export type Proof = {
  id: string;
  base: string;
  failsBefore: boolean;
  passesAfter: boolean;
  note: string;
};

function run(command: string[], cwd: string) {
  const result = Bun.spawnSync(command, { cwd, stdout: "pipe", stderr: "pipe" });
  const output = `${result.stdout.toString()}${result.stderr.toString()}`.trim();
  return { ok: result.exitCode === 0, output };
}

export function defaultBase(): string {
  const tag = run(["git", "rev-parse", "--verify", "--quiet", `refs/tags/${START_TAG}`], ROOT);
  return tag.ok ? START_TAG : "HEAD";
}

const folderNames = (folder: string) =>
  existsSync(folder) ? readdirSync(folder, { withFileTypes: true }) : [];

export function patchIds(): string[] {
  const files = folderNames(PATCHES).filter((entry) => entry.name.endsWith(".patch"));
  return files.map((entry) => entry.name.replace(/\.patch$/, ""));
}

export function holdoutIds(): string[] {
  const folders = folderNames(HOLDOUTS).filter((entry) => entry.isDirectory());
  return folders.map((entry) => entry.name);
}

export function allIds(): string[] {
  const ids = new Set([...holdoutIds(), ...patchIds()]);
  return [...ids].sort((left, right) => left.localeCompare(right, "en", { numeric: true }));
}

function exportTree(base: string, scratch: string, id: string): string {
  const folder = mkdtempSync(join(scratch, `${id}-`));
  copyTree(base, folder);
  return folder;
}

let baseRef = "HEAD";
const holdoutRun = (id: string, tree: string) => {
  const command = ["bun", join(ROOT, "scripts", "holdout.ts"), id, "--verbose", "--root", tree];
  const spawned = Bun.spawnSync(command, {
    cwd: ROOT,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, ILINEAR_BASE: baseRef },
  });
  const output = `${spawned.stdout.toString()}${spawned.stderr.toString()}`.trim();
  return { ok: spawned.exitCode === 0, output };
};

export function proveTicket(id: string, defaultRef: string, scratch: string): Proof {
  const base = baseOf(id) ?? defaultRef;
  baseRef = base;
  const proof: Proof = { id, base, failsBefore: false, passesAfter: false, note: "" };
  if (!existsSync(join(HOLDOUTS, id))) return { ...proof, note: `no holdout/${id}/ folder` };
  const tree = exportTree(base, scratch, id);
  for (const parent of parentsOf(id)) {
    const landed = run(["git", "apply", join(PATCHES, `${parent}.patch`)], tree);
    if (!landed.ok)
      return { ...proof, note: `parent ${parent} patch does not apply: ${landed.output}` };
  }
  const before = holdoutRun(id, tree);
  // Failing for the wrong reason (a crash, a timeout, no AC test) does not count.
  const unfair = before.ok ? null : unfairFailure(before.output);
  if (unfair) return { ...proof, note: unfair };
  proof.failsBefore = !before.ok;
  const patch = join(PATCHES, `${id}.patch`);
  if (!existsSync(patch)) return { ...proof, note: `no finished/reference/${id}.patch` };
  const applied = run(["git", "apply", patch], tree);
  if (!applied.ok) return { ...proof, note: `patch does not apply: ${applied.output}` };
  proof.passesAfter = holdoutRun(id, tree).ok;
  return proof;
}

const mark = (ok: boolean) => (ok ? "yes" : "no");

export function proofLine(proof: Proof): string {
  const line = `PROOF ${proof.id} on ${proof.base} fails-before=${mark(proof.failsBefore)}`;
  const note = proof.note ? `  (${proof.note})` : "";
  return `${line} passes-after=${mark(proof.passesAfter)}${note}`;
}

function parseArguments(args: string[]): { base: string; ids: string[] } {
  const baseAt = args.indexOf("--base");
  const base = baseAt >= 0 ? args[baseAt + 1] : defaultBase();
  const baseValue = baseAt >= 0 ? baseAt + 1 : -1;
  const ids = args.filter((arg, index) => !arg.startsWith("--") && index !== baseValue);
  return { base, ids };
}

if (import.meta.main) {
  const parsed = parseArguments(process.argv.slice(2));
  const ids = parsed.ids.length > 0 ? parsed.ids : allIds();
  const scratch = mkdtempSync(join(tmpdir(), "holdout-proof-"));
  let proofs: Proof[] = [];
  try {
    proofs = ids.map((id) => proveTicket(id, parsed.base, scratch));
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
  for (const proof of proofs) console.log(proofLine(proof));
  const good = proofs.filter((proof) => proof.failsBefore && proof.passesAfter);
  const misses = proofs.length - good.length;
  console.log(`holdout-proof: ${good.length}/${proofs.length} proven, default base ${parsed.base}`);
  if (proofs.length === 0 || misses > 0) process.exit(1);
}
