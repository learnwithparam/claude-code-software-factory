// How an agent stage runs. The runner never knows which one it has:
// - liveExecutor: one fresh `claude -p` process per stage, flags from config/claude-code.ts;
// - replayExecutor: a recorded real run from finished/recordings/<ID>/, checked before use;
// - tests pass their own function, so the state machine is tested with no model at all.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { ALIAS, headless } from "../config/claude-code";
import { git, headSha, runCommand } from "./git";
import { checkRecording, hashListed, readInit, readManifest } from "./recordings";
import type { Stage } from "./schema";

// The verify stage saves the change as this file in the run folder, for the reviewer.
export const CHANGE_DIFF = "change.diff";

export type StageRequest = {
  stage: Stage;
  round: number;
  ticketId: string;
  // The type from the ticket's backlog file: the same one verify picks its gates by.
  changeType: string;
  runDir: string;
  workDir: string;
  configRoot: string;
  inputFile: string;
  outputFile: string;
  feedbackFile: string | null;
  hints: string;
  transcriptFile: string;
};

// sessionId comes from the stage's own init event. problem is set when the stage could not run.
export type StageResult = { sessionId: string | null; problem?: string };
export type StageExecutor = (request: StageRequest) => Promise<StageResult>;

// Round 1 files sit at the top of the run folder; later rounds go in round<N>/.
export function roundFile(name: string, round: number): string {
  return round === 1 ? name : `round${round}/${name}`;
}

// A stage whose agent has no Write tool cannot save a file. The factory saves its last reply.
export function savesReply(request: StageRequest): boolean {
  if (!request.stage.agent) return false;
  const tools = readAgent(request.configRoot, request.stage.agent).tools;
  return !/\bWrite\b/.test(tools);
}

// Skills the stage needs. Agent files are not listed: they already are the system prompt.
const skillFiles = (stage: Stage) =>
  stage.needs.filter((file) => file.startsWith(".claude/skills/"));

export function stagePrompt(request: StageRequest): string {
  const where = (file: string) => relative(request.workDir, file);
  const ticketFile = where(join(request.runDir, "ticket.md"));
  const output = where(request.outputFile);
  const input = where(request.inputFile);
  const start =
    input === ticketFile
      ? `Start from ${ticketFile}.`
      : `Start from these two files: ${ticketFile} and ${input}.`;
  const lines = [
    `You are the ${request.stage.id} stage of the factory, working on ticket ${request.ticketId}.`,
    start,
  ];
  const skills = skillFiles(request.stage);
  if (skills.length > 0) {
    lines.push(
      `Follow the steps in ${skills.join(" and ")}, with ${request.ticketId} as the ticket.`,
    );
  }
  const diff = join(request.runDir, CHANGE_DIFF);
  if (existsSync(diff)) lines.push(`The code change so far is in ${where(diff)}.`);
  lines.push("No person can answer questions in this run. Put each open choice under Assumptions.");
  if (savesReply(request)) {
    lines.push(`Your last reply is saved as ${output}. Make it only the content of that file.`);
    lines.push(
      "Skip any step that writes a file or runs a command. The factory checks your reply.",
    );
  } else {
    lines.push(`Write your result to ${output} and nothing else in that folder.`);
  }
  if (request.feedbackFile) {
    lines.push(`The last round did not pass. Read ${where(request.feedbackFile)} to see why.`);
  }
  if (request.hints) lines.push(`A human left these hints:\n${request.hints}`);
  lines.push("If you change code, commit it on this branch before you finish.");
  return lines.join("\n");
}

// The text of the last result event in a stream-json transcript.
export function lastReply(transcript: string): string {
  const results = transcript
    .split("\n")
    .filter((line) => line.startsWith("{"))
    .map((line) => JSON.parse(line) as { type?: string; result?: string })
    .filter((event) => event.type === "result" && typeof event.result === "string");
  return results.at(-1)?.result?.trim() ?? "";
}

type AgentFile = { body: string; tools: string; model: string };

function readAgent(configRoot: string, agent: string): AgentFile {
  const text = readFileSync(join(configRoot, ".claude", "agents", `${agent}.md`), "utf8");
  const match = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  const front = match?.[1] ?? "";
  const field = (key: string) =>
    front.match(new RegExp(`^${key}:\\s*(.+)$`, "m"))?.[1]?.trim() ?? "";
  return { body: (match?.[2] ?? text).trim(), tools: field("tools"), model: field("model") };
}

// The allowed-tools list in a skill's frontmatter, one "  - Tool" line each.
export function skillTools(configRoot: string, file: string): string[] {
  const text = readFileSync(join(configRoot, file), "utf8");
  const front = text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
  const list = front.match(/^allowed-tools:\n((?:\s+- .+\n?)+)/m)?.[1] ?? "";
  const lines = list.split("\n");
  const tools = lines.map((line) => line.replace(/^\s+- /, "").trim());
  return tools.filter(Boolean);
}

// dontAsk denies every tool nobody named. An agent stage gets its agent's tools.
// A stage with no agent gets the tools its skills name, and nothing more.
export function stageTools(request: StageRequest): string {
  const stage = request.stage;
  if (stage.agent) return readAgent(request.configRoot, stage.agent).tools;
  const tools = skillFiles(stage).flatMap((file) => skillTools(request.configRoot, file));
  return [...new Set(tools)].join(",");
}

export function claudeArguments(request: StageRequest): string[] {
  const stage = request.stage;
  const agent = stage.agent ? readAgent(request.configRoot, stage.agent) : null;
  const model = agent?.model || ALIAS[stage.role];
  const argv = ["claude", ...headless(stage.maxTurns), "--model", model];
  const tools = stageTools(request);
  if (tools) argv.push("--allowedTools", tools);
  if (agent?.body) argv.push("--append-system-prompt", agent.body);
  // --allowedTools takes many values. Without "--" the CLI reads the prompt as one more tool.
  argv.push("--", stagePrompt(request));
  return argv;
}

export function savePatch(request: StageRequest, before: string): void {
  const after = headSha(request.workDir);
  if (!before || after === before) return;
  const patch = git(request.workDir, "diff", "--binary", before, after).output;
  const file = join(request.runDir, roundFile(`${request.stage.id}.patch`, request.round));
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, patch);
}

// What each claude -p child gets on top of this process's env. The guard reads these names.
export function stageEnv(request: StageRequest): Record<string, string> {
  return {
    // biome-ignore-start lint/style/useNamingConvention: the factory's hooks read these names.
    FACTORY_STAGE: request.stage.id,
    FACTORY_RUN_DIR: request.runDir,
    FACTORY_TICKET: request.ticketId,
    SDLC_CHANGE_TYPE: request.changeType,
    // biome-ignore-end lint/style/useNamingConvention: the hook variables end here.
  };
}

export const liveExecutor: StageExecutor = async (request) => {
  const before = headSha(request.workDir);
  mkdirSync(dirname(request.transcriptFile), { recursive: true });
  const claude = Bun.spawn(claudeArguments(request), {
    cwd: request.workDir,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, ...stageEnv(request) },
  });
  const transcript = await new Response(claude.stdout).text();
  await claude.exited;
  writeFileSync(request.transcriptFile, transcript);
  savePatch(request, before);
  const reply = savesReply(request) ? lastReply(transcript) : "";
  if (reply) writeFileSync(request.outputFile, `${reply}\n`);
  const init = readInit(transcript);
  if (!init.ok) {
    const errorText = (await new Response(claude.stderr).text()).trim();
    return { sessionId: null, problem: `claude did not start: ${errorText.split("\n")[0]}` };
  }
  return { sessionId: init.sessionId };
};

// A stage that changed no code has no patch. A patch the manifest lists but that is gone is an
// error: skipping it would let the replay carry on without the change it recorded.
// A later lesson can move the lines around a recorded change. The 3-way merge then fits the
// patch the way git fits a branch, and a real overlap still fails.
function applyRecordedPatch(recordingsDir: string, file: string, workDir: string): string | null {
  const manifest = readManifest(recordingsDir);
  if (!existsSync(join(recordingsDir, file))) {
    const wasListed = manifest.some((entry) => entry.file === file);
    return wasListed ? `${file} is listed in the manifest but missing` : null;
  }
  const listed = hashListed(recordingsDir, file, manifest);
  if (listed) return listed;
  const applied = runCommand(
    ["git", "apply", "--3way", "--whitespace=nowarn", join(recordingsDir, file)],
    workDir,
  );
  if (applied.code !== 0) return `${file} no longer fits the code: ${applied.output.trim()}`;
  git(workDir, "add", "-A");
  git(workDir, "commit", "-q", "-m", `factory replay: ${file}`);
  return null;
}

function recordedOutput(recordingsDir: string, request: StageRequest): string {
  const name = relative(request.runDir, request.outputFile);
  const perRound = join(request.ticketId, `round${request.round}`, name);
  if (existsSync(join(recordingsDir, perRound))) return perRound;
  return join(request.ticketId, name);
}

// Replays one stage from a real recording. The recording must pass checkRecording() first.
export function replayExecutor(recordingsDir: string): StageExecutor {
  return async (request) => {
    const transcript = join(
      request.ticketId,
      roundFile(`${request.stage.id}.jsonl`, request.round),
    );
    const checked = checkRecording(recordingsDir, transcript);
    if (!checked.ok) return { sessionId: null, problem: checked.why };
    const output = recordedOutput(recordingsDir, request);
    if (!existsSync(join(recordingsDir, output))) {
      return { sessionId: null, problem: `no recorded ${output}` };
    }
    const outputListed = hashListed(recordingsDir, output, readManifest(recordingsDir));
    if (outputListed) return { sessionId: null, problem: outputListed };
    mkdirSync(dirname(request.transcriptFile), { recursive: true });
    copyFileSync(join(recordingsDir, transcript), request.transcriptFile);
    copyFileSync(join(recordingsDir, output), request.outputFile);
    const patch = join(request.ticketId, roundFile(`${request.stage.id}.patch`, request.round));
    const patchProblem = applyRecordedPatch(recordingsDir, patch, request.workDir);
    if (patchProblem) return { sessionId: null, problem: patchProblem };
    return { sessionId: checked.sessionId };
  };
}
