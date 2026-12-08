// What each live stage is told, and what the factory saves for a stage that cannot write files.
// It uses the repo's real agents and workflow, so a change to them shows up here. No model runs.
import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "../../scripts/structure";
import {
  CHANGE_DIFF,
  claudeArguments,
  lastReply,
  type StageRequest,
  savesReply,
  stageEnv,
  stagePrompt,
  stageTools,
} from "../executors";
import { outcomeOf } from "../run";
import { Workflow } from "../schema";

const workflow = Workflow.parse(
  JSON.parse(readFileSync(join(ROOT, ".ai-sdlc/workflows.json"), "utf8")),
);

function request(stageId: string): StageRequest {
  const stage = workflow.stages.find((candidate) => candidate.id === stageId);
  if (!stage) throw new Error(`no ${stageId} stage in workflows.json`);
  const runDir = mkdtempSync(join(tmpdir(), "stage-"));
  return {
    stage,
    round: 1,
    ticketId: "ILI-107",
    changeType: "feature",
    runDir,
    workDir: runDir,
    configRoot: ROOT,
    inputFile: join(runDir, stage.input),
    outputFile: join(runDir, stage.output),
    feedbackFile: null,
    hints: "",
    transcriptFile: join(runDir, `${stageId}.jsonl`),
  };
}

test("the read-only planner and reviewer are told their reply is the file", () => {
  for (const stageId of ["spec", "review"]) {
    const asked = request(stageId);
    expect(savesReply(asked)).toBe(true);
    expect(stagePrompt(asked)).toContain("Your last reply is saved as");
    expect(stagePrompt(asked)).not.toContain("Write your result");
    expect(stagePrompt(asked)).toContain("Skip any step that writes a file or runs a command.");
  }
});

test("the builder can write, so it is told to write the file", () => {
  const asked = request("build");
  expect(savesReply(asked)).toBe(false);
  expect(stagePrompt(asked)).toContain("Write your result to build.md");
  expect(stagePrompt(asked)).not.toContain("Skip any step that writes a file");
});

test("triage, whose input is the ticket, is told to start from the ticket once", () => {
  expect(stagePrompt(request("triage"))).toContain("Start from ticket.md.");
  expect(stagePrompt(request("spec"))).toContain("Start from these two files: ticket.md and");
});

test("a stage is pointed at the skill it needs", () => {
  expect(stagePrompt(request("triage"))).toContain(".claude/skills/triage/SKILL.md");
  expect(stagePrompt(request("spec"))).toContain(".claude/skills/grill-and-spec/SKILL.md");
});

test("the reviewer is pointed at the change once verify saved it", () => {
  const asked = request("review");
  expect(stagePrompt(asked)).not.toContain(CHANGE_DIFF);
  writeFileSync(join(asked.runDir, CHANGE_DIFF), "diff --git a/x b/x\n");
  expect(stagePrompt(asked)).toContain(`The code change so far is in ${CHANGE_DIFF}`);
});

test("the saved reply is the text of the last result event", () => {
  const stream = [
    '{"type":"system","subtype":"init","session_id":"s"}',
    '{"type":"assistant","message":{}}',
    '{"type":"result","result":"## Acceptance\\n- AC-1"}',
  ].join("\n");
  expect(lastReply(stream)).toBe("## Acceptance\n- AC-1");
  expect(lastReply('{"type":"system"}')).toBe("");
});

test("the reviewer's blocking verdict sends the run back to build", () => {
  const folder = mkdtempSync(join(tmpdir(), "verdict-"));
  const review = join(folder, "review.md");
  writeFileSync(review, "One problem.\n\n**VERDICT: blocking**\n");
  expect(outcomeOf(review, true)).toBe("changes");
  writeFileSync(review, "No problems.\n\nVERDICT: clean\n");
  expect(outcomeOf(review, true)).toBe("done");
});

test("a review with no verdict, or with both, is never taken as clean", () => {
  const folder = mkdtempSync(join(tmpdir(), "verdict-"));
  const review = join(folder, "review.md");
  writeFileSync(review, "Looks fine to me.\n");
  expect(outcomeOf(review, true)).toBe("changes");
  writeFileSync(review, "VERDICT: clean\nVERDICT: blocking\n");
  expect(outcomeOf(review, true)).toBe("changes");
});

test("a stage with no agent gets exactly the tools its skill names", () => {
  const tools = stageTools(request("triage")).split(",");
  expect(tools).toContain("Write");
  expect(tools).toContain("Bash(bun run risk *)");
  expect(tools).not.toContain("Bash");
  expect(stageTools(request("review"))).toBe("Read, Grep, Glob");
});

test("the prompt comes after --, so --allowedTools never swallows it", () => {
  const argv = claudeArguments(request("triage"));
  const marker = argv.indexOf("--");
  expect(marker).toBeGreaterThan(argv.indexOf("--allowedTools"));
  expect(argv[marker + 1]).toBe(stagePrompt(request("triage")));
  expect(marker).toBe(argv.length - 2);
});

test("each claude -p child is told the backlog type, and triage.json cannot change it", () => {
  const build = { ...request("build"), changeType: "bug" };
  writeFileSync(join(build.runDir, "triage.json"), JSON.stringify({ type: "feature" }));
  expect(stageEnv(build).SDLC_CHANGE_TYPE).toBe("bug");
  expect(stageEnv(build).FACTORY_TICKET).toBe("ILI-107");
});
