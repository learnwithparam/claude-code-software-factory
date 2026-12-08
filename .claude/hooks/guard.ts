// PreToolUse guard: blocks a tool call that breaks a rule in .ai-sdlc/governance.json and logs it.
// Claude Code runs it before each Bash, Read, Grep, Glob, Write and Edit call. Exit 2 blocks it,
// and the reason on stderr goes back to Claude. Each block adds one line to audit.jsonl.
// This is a text match, so a command that builds a name at run time can slip past it.
// It is one layer: the deny rules in settings.json and the gates in CI are the others.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { hiddenFolders, namedFolder } from "./hidden";
import { findSecret } from "./secret-shapes";

export type Governance = {
  hiddenPaths: string[];
  protectedPaths: string[];
  secretPaths: string[];
  boundaryRules: { from: string; denyImport: string }[];
};

export type ToolCall = {
  tool_name: string;
  tool_input: Record<string, unknown>;
  cwd?: string;
};

export type Block = { rule: string; reason: string; target: string };

// Commands that cannot be taken back, or that skip the checks.
const DANGEROUS: { rule: string; pattern: RegExp; reason: string }[] = [
  {
    rule: "rm-rf",
    pattern: /\brm\b(?=.*\s(-\w*r|--recursive))(?=.*\s(-\w*f|--force))/,
    reason: "rm -rf deletes with no undo",
  },
  {
    rule: "force-push",
    pattern: /\bgit\s+push\b.*(--force\b|-f\b|--force-with-lease)/,
    reason: "a force push rewrites shared history",
  },
  { rule: "no-verify", pattern: /--no-verify\b/, reason: "--no-verify skips the git hooks" },
  {
    rule: "merge-side",
    pattern: /\bgit\s+(merge|pull)\b.*\s(-[sX]|--strategy\b|--strategy-option\b|--squash\b)/,
    reason: "a merge strategy that picks one side can drop the other side's tests",
  },
  {
    rule: "reset-hard",
    pattern: /\bgit\s+reset\s+--hard\b/,
    reason: "git reset --hard throws away work",
  },
];

const ENV_FILE = /(^|[^\w.-])\.env(\.[\w-]+)?(?![\w.])/;

const text = (value: unknown) => (typeof value === "string" ? value : "");
const matches = (patterns: string[], path: string) =>
  patterns.some((pattern) => new Bun.Glob(pattern).match(path));

// Resolves "./x", "a/../holdout/x" and absolute paths to one path from the project root, so a
// detour or a session in a subfolder cannot hide it. A path outside the repo keeps its "..".
function repoPath(call: ToolCall, value: unknown, root: string): string {
  const path = text(value);
  if (!path) return "";
  return relative(root, resolve(call.cwd ?? root, path));
}

// The fixed start of a glob, such as ".claude/hooks/" for ".claude/hooks/**".
const literalStart = (pattern: string) => pattern.split("*")[0] ?? "";
const SHELL_WRITE = /(>|\btee\b|\bsed\s+-i|\bmv\b|\bcp\b|\brm\b|\bchmod\b|\btruncate\b|--output\b)/;

// The rule keeps its name, holdout, so the audit log reads the same in every repo.
const hiddenBlock = (folder: string, target: string): Block => ({
  rule: "holdout",
  reason: `${folder}/ is for the verify stage only`,
  target,
});

function checkBash(governance: Governance, command: string): Block | null {
  for (const danger of DANGEROUS) {
    if (danger.pattern.test(command))
      return { rule: danger.rule, reason: danger.reason, target: command };
  }
  // A hidden folder named anywhere as a whole word: "cd x", "node -e", a joined string. A commit
  // message that names it is blocked too; reword it. Base64 still slips past, so the hidden
  // tests also run outside the agent, in the verify stage.
  const hidden = namedFolder(hiddenFolders(governance.hiddenPaths), command);
  if (hidden) return hiddenBlock(hidden, command);
  if (ENV_FILE.test(command.replaceAll(".env.example", ""))) {
    return { rule: "secret-file", reason: "an env file holds secrets", target: command };
  }
  const named = (patterns: string[]) =>
    patterns.map(literalStart).find((start) => start.length > 1 && command.includes(start));
  const secretPath = named(governance.secretPaths.filter((pattern) => !pattern.startsWith("**")));
  if (secretPath) {
    return { rule: "secret-file", reason: "this path holds secrets", target: command };
  }
  const protectedPath = named(governance.protectedPaths);
  if (protectedPath && SHELL_WRITE.test(command)) {
    return { rule: "protected", reason: "a protected path needs a human", target: command };
  }
  return null;
}

function checkPath(governance: Governance, path: string, writes: boolean): Block | null {
  const hidden = hiddenFolders(governance.hiddenPaths).find(
    (folder) => path === folder || path.startsWith(`${folder}/`),
  );
  if (hidden) return hiddenBlock(hidden, path);
  if (matches(governance.secretPaths, path)) {
    return { rule: "secret-file", reason: "this file holds secrets", target: path };
  }
  if (writes && matches(governance.protectedPaths, path)) {
    return { rule: "protected", reason: "a protected path needs a human", target: path };
  }
  return null;
}

// A web file that imports from services/ breaks a boundary rule, however the path is written.
function checkImports(governance: Governance, path: string, content: string): Block | null {
  for (const boundary of governance.boundaryRules) {
    if (!path.startsWith(boundary.from)) continue;
    const imports = [...content.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)];
    const banned = imports.find((hit) => (hit[1] ?? "").includes(boundary.denyImport));
    if (banned) {
      const reason = `${boundary.from} may not import from ${boundary.denyImport}`;
      return { rule: "boundary", reason, target: `${path}: ${banned[1]}` };
    }
  }
  return null;
}

// All new text a write tool carries: Write, Edit, each MultiEdit edit and a notebook cell.
function newText(input: Record<string, unknown>): string {
  const edits = Array.isArray(input.edits) ? (input.edits as Record<string, unknown>[]) : [];
  const newStrings = edits.map((edit) => edit.new_string);
  const parts = [input.content, input.new_string, input.new_source, ...newStrings];
  return parts.map(text).join("\n");
}

// The test lock: on a bug or security ticket, a test that is already in git is the spec. Claude
// may add new tests, but an edit to an old one could make a wrong fix pass. Inside a factory run
// after triage, a missing or unknown type locks too: the lock fails closed. This is the early
// warning. The test-lock gate in verify/gates.ts diffs against the base, so a write this text
// match misses still fails there. Names are compared in lower case, as on a Mac disk.
const LOCKED_TYPES = ["bug", "security"];
const OPEN_TYPES = ["feature", "dependency", "port"];
const TEST_FILE = ["**/*.test.ts", "**/*.spec.ts", "**/tests/**"];
const TEST_IN_COMMAND = /\.(test|spec)\.ts\b|(^|[\s/"'])tests\//i;
const TEST_NAME = /\.(test|spec)\.ts$/;
const GIT_WRITE = /\bgit\s+(rm|mv|checkout|restore|apply)\b|\bpatch\b/;

// afterTriage is true inside a factory run once triage is done. ticketFile is the run's backlog
// file: the factory reads the ticket's type from it, so no stage may change it.
export type TestLock = {
  changeType: string;
  afterTriage: boolean;
  ticketFile: string;
  tracked: (path: string) => boolean;
};

function locked(lock: TestLock | undefined): boolean {
  if (!lock) return false;
  if (LOCKED_TYPES.includes(lock.changeType)) return true;
  return lock.afterTriage && !OPEN_TYPES.includes(lock.changeType);
}

const lockReason = (lock: TestLock) =>
  `a ${lock.changeType || "untyped"} ticket may add tests, not change one that exists`;

// The files a run's type and plan come from belong to the runner and the human, not to Claude.
// named says if a lower-case file name appears in the path or command.
function runnerFile(lock: TestLock, named: (file: string) => boolean): string | null {
  if (lock.ticketFile && named(lock.ticketFile.toLowerCase())) {
    return "the ticket file is the human's spec";
  }
  if (lock.afterTriage && named("triage.json")) return "triage.json is fixed once triage is done";
  return null;
}

function checkTestLock(lock: TestLock | undefined, path: string): Block | null {
  if (!lock) return null;
  const lower = path.toLowerCase();
  const owned = runnerFile(lock, (file) => lower === file || lower.endsWith(`/${file}`));
  if (owned) return { rule: "test-lock", reason: owned, target: path };
  if (!locked(lock)) return null;
  // A test reached through a path outside the project cannot be checked in git: fail closed.
  const outside = lower.startsWith("..") && TEST_NAME.test(lower);
  if (!outside && (!matches(TEST_FILE, lower) || !lock.tracked(path))) return null;
  return { rule: "test-lock", reason: lockReason(lock), target: path };
}

// A shell write that names a test file or triage.json. This cannot tell an old test from a new
// one, so on a locked ticket new tests go through Write, not the shell.
function checkShellTestLock(lock: TestLock | undefined, command: string): Block | null {
  if (!lock) return null;
  // "2>&1" and "> /dev/null" write no file, so they do not count.
  const writes = command.replace(/\d*>&\d+/g, "").replace(/\d*>\s*\/dev\/null/g, "");
  if (!SHELL_WRITE.test(writes) && !GIT_WRITE.test(writes)) return null;
  const lower = command.toLowerCase();
  const owned = runnerFile(lock, (file) => lower.includes(file));
  if (owned) return { rule: "test-lock", reason: owned, target: command };
  if (!locked(lock) || !TEST_IN_COMMAND.test(command)) return null;
  return { rule: "test-lock", reason: lockReason(lock), target: command };
}

// A Grep or Glob whose pattern names a hidden folder.
function checkSearch(governance: Governance, call: ToolCall): Block | null {
  if (call.tool_name !== "Grep" && call.tool_name !== "Glob") return null;
  const pattern = text(call.tool_input.pattern) + text(call.tool_input.glob);
  const hidden = hiddenFolders(governance.hiddenPaths).find((folder) => pattern.includes(folder));
  return hidden ? hiddenBlock(hidden, pattern) : null;
}

// root is the project root. Every path is read from it, the same root git ls-files runs in.
export function decide(
  governance: Governance,
  call: ToolCall,
  lock?: TestLock,
  root = call.cwd ?? process.cwd(),
): Block | null {
  const input = call.tool_input;
  if (call.tool_name === "Bash") {
    const command = text(input.command);
    return checkBash(governance, command) ?? checkShellTestLock(lock, command);
  }
  const path = repoPath(call, input.file_path ?? input.notebook_path ?? input.path, root);
  const writes = ["Write", "Edit", "MultiEdit", "NotebookEdit"].includes(call.tool_name);
  const pathBlock = path ? checkPath(governance, path, writes) : null;
  if (pathBlock) return pathBlock;
  const searchBlock = checkSearch(governance, call);
  if (searchBlock) return searchBlock;
  if (!writes) return null;
  const locked = checkTestLock(lock, path);
  if (locked) return locked;
  const content = newText(input);
  const secret = findSecret(content);
  if (secret) return { rule: "secret", reason: `the new text holds ${secret}`, target: path };
  return checkImports(governance, path, content);
}

// The factory sets FACTORY_RUN_DIR, so a run's blocks land in its own folder.
export function auditFile(root: string): string {
  const runDir = process.env.FACTORY_RUN_DIR;
  return runDir ? join(runDir, "audit.jsonl") : join(root, ".ai-sdlc", "runs", "audit.jsonl");
}

// Fail closed: a tool call the guard cannot read is a call it cannot vouch for.
function readCall(): ToolCall {
  try {
    return JSON.parse(readFileSync(0, "utf8")) as ToolCall;
  } catch {
    console.error("Blocked: the guard could not read the tool call.");
    process.exit(2);
  }
}

function main() {
  const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
  const call = readCall();
  const governance = JSON.parse(readFileSync(join(root, ".ai-sdlc", "governance.json"), "utf8"));
  // git exits 1 for a file it does not track. Any other failure counts as tracked: fail closed.
  const tracked = (path: string) =>
    Bun.spawnSync(["git", "ls-files", "--error-unmatch", "--", `:(icase)${path}`], { cwd: root })
      .exitCode !== 1;
  const stage = process.env.FACTORY_STAGE ?? "";
  const ticket = process.env.FACTORY_TICKET ?? "";
  const lock = {
    changeType: process.env.SDLC_CHANGE_TYPE ?? "",
    afterTriage: stage !== "" && stage !== "triage",
    ticketFile: ticket ? `backlog/${ticket}.md` : "",
    tracked,
  };
  const block = decide(governance, call, lock, root);
  if (!block) process.exit(0);
  const file = auditFile(root);
  if (!existsSync(dirname(file))) mkdirSync(dirname(file), { recursive: true });
  const line = { at: new Date().toISOString(), tool: call.tool_name, ...block };
  appendFileSync(file, `${JSON.stringify(line)}\n`);
  console.error(
    `Blocked by the ${block.rule} rule: ${block.reason}. Ask a human if this is truly needed.`,
  );
  process.exit(2);
}

// Fail closed: a guard that crashes, or cannot read governance.json, blocks the call.
function guarded() {
  try {
    main();
  } catch (error) {
    console.error(`Blocked: the guard failed (${String(error)}).`);
    process.exit(2);
  }
}

if (import.meta.main) guarded();
