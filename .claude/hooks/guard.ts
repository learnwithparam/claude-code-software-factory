// PreToolUse guard: blocks a tool call that breaks a rule in .ai-sdlc/governance.json and logs it.
// Claude Code runs it before every Bash, Read, Grep, Glob, Write and Edit call. Exit 2 blocks the call,
// and the reason on stderr goes back to Claude. Each block adds one line to audit.jsonl.
// This is a text match, so a command that builds a name at run time can slip past it.
// It is one layer: the deny rules in settings.json and the gates in CI are the others.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative } from "node:path";
import { findSecret } from "../../scripts/secret-shapes";

export type Governance = {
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
    pattern: /\brm\s+(-\w*r\w*f|-\w*f\w*r)\b/,
    reason: "rm -rf deletes with no undo",
  },
  {
    rule: "force-push",
    pattern: /\bgit\s+push\b.*(--force\b|-f\b|--force-with-lease)/,
    reason: "a force push rewrites shared history",
  },
  { rule: "no-verify", pattern: /--no-verify\b/, reason: "--no-verify skips the git hooks" },
  {
    rule: "reset-hard",
    pattern: /\bgit\s+reset\s+--hard\b/,
    reason: "git reset --hard throws away work",
  },
];

// holdout as a folder or as the script that runs it. Plain words such as "holdout tests" pass.
const HOLDOUT = /(^|[\s"'=:/(])holdout\/|\bbun\s+(run\s+)?(scripts\/)?holdout\b/;
const ENV_FILE = /(^|[^\w.-])\.env(\.[\w-]+)?(?![\w.])/;

const text = (value: unknown) => (typeof value === "string" ? value : "");
const matches = (patterns: string[], path: string) =>
  patterns.some((pattern) => new Bun.Glob(pattern).match(path));

function repoPath(call: ToolCall, value: unknown): string {
  const path = text(value);
  if (!path) return "";
  const root = call.cwd ?? process.cwd();
  return isAbsolute(path) ? relative(root, path) : path.replace(/^\.\//, "");
}

function checkBash(command: string): Block | null {
  for (const danger of DANGEROUS) {
    if (danger.pattern.test(command))
      return { rule: danger.rule, reason: danger.reason, target: command };
  }
  if (HOLDOUT.test(command)) {
    return { rule: "holdout", reason: "holdout/ is for the verify stage only", target: command };
  }
  if (ENV_FILE.test(command.replaceAll(".env.example", ""))) {
    return { rule: "secret-file", reason: "an env file holds secrets", target: command };
  }
  return null;
}

function checkPath(governance: Governance, path: string, writes: boolean): Block | null {
  if (path === "holdout" || path.startsWith("holdout/")) {
    return { rule: "holdout", reason: "holdout/ is for the verify stage only", target: path };
  }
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

export function decide(governance: Governance, call: ToolCall): Block | null {
  const input = call.tool_input;
  if (call.tool_name === "Bash") return checkBash(text(input.command));
  const path = repoPath(call, input.file_path ?? input.path);
  const writes = ["Write", "Edit", "MultiEdit"].includes(call.tool_name);
  const pathBlock = path ? checkPath(governance, path, writes) : null;
  if (pathBlock) return pathBlock;
  if (call.tool_name === "Grep" || call.tool_name === "Glob") {
    const pattern = text(input.pattern) + text(input.glob);
    if (pattern.includes("holdout")) {
      return { rule: "holdout", reason: "holdout/ is for the verify stage only", target: pattern };
    }
  }
  if (!writes) return null;
  const content = text(input.content) + text(input.new_string);
  const secret = findSecret(content);
  if (secret) return { rule: "secret", reason: `the new text holds ${secret}`, target: path };
  return checkImports(governance, path, content);
}

// The factory sets FACTORY_RUN_DIR, so a run's blocks land in its own folder.
export function auditFile(root: string): string {
  const runDir = process.env.FACTORY_RUN_DIR;
  return runDir ? join(runDir, "audit.jsonl") : join(root, ".ai-sdlc", "audit.jsonl");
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
  const block = decide(governance, call);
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

if (import.meta.main) main();
