// Instructions log: Claude Code runs it each time a CLAUDE.md or rule file loads into context.
// It adds one line per file to .ai-sdlc/runs/instructions.jsonl (or $FACTORY_RUN_DIR), with the
// file, why it loaded and how many lines it has. It never blocks: this event cannot block.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

// biome-ignore-start lint/style/useNamingConvention: Claude Code's hook input keys.
type LoadedInput = {
  file_path?: string;
  load_reason?: string;
  memory_type?: string;
  cwd?: string;
};
// biome-ignore-end lint/style/useNamingConvention: the hook input keys end here.

export type Loaded = { file: string; scope: string; reason: string; lines: number };

const lineCount = (path: string) =>
  existsSync(path) ? readFileSync(path, "utf8").split("\n").length : 0;

// One log line for one loaded file. The path is relative to the project when it is inside it.
export function loadedLine(input: LoadedInput, project: string): Loaded | null {
  if (!input.file_path) return null;
  const inside = input.file_path.startsWith(project);
  const file = inside ? relative(project, input.file_path) : input.file_path;
  const scope = input.memory_type ?? "";
  return { file, scope, reason: input.load_reason ?? "", lines: lineCount(input.file_path) };
}

export function logFile(project: string): string {
  const runDir = process.env.FACTORY_RUN_DIR;
  return runDir
    ? join(runDir, "instructions.jsonl")
    : join(project, ".ai-sdlc/runs/instructions.jsonl");
}

if (import.meta.main) {
  const input = JSON.parse(await Bun.stdin.text()) as LoadedInput;
  const project = process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd();
  const line = loadedLine(input, project);
  if (line) {
    const path = logFile(project);
    mkdirSync(dirname(path), { recursive: true });
    appendFileSync(path, `${JSON.stringify(line)}\n`);
  }
}
