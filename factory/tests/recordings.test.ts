// A recording counts only with a real init line and a matching sha256 in manifest.json.
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkRecording, sha256 } from "../recordings";
import { write } from "./fixture";

let folder = "";
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "factory-recordings-"));
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

function initLine(apiKeySource: string, cwd = "/home/learner/factory"): string {
  const event = {
    cwd,
    type: "system",
    subtype: "init",
    claude_code_version: "2.3.0",
    session_id: "session-one",
    apiKeySource,
  };
  return `${JSON.stringify(event)}\n{"type":"result"}\n`;
}

function record(file: string, text: string, listed = text): void {
  write(folder, file, text);
  const manifest = [{ file, sha256: sha256(listed) }];
  writeFileSync(join(folder, "manifest.json"), JSON.stringify(manifest));
}

describe("checkRecording", () => {
  test("a real init line with a listed hash passes", () => {
    record("ILI-1/triage.jsonl", initLine("none"));
    expect(checkRecording(folder, "ILI-1/triage.jsonl")).toEqual({
      ok: true,
      sessionId: "session-one",
      version: "2.3.0",
    });
  });

  test("a file with no init line is refused", () => {
    record("ILI-1/triage.jsonl", '{"type":"active_goal","value":null}\n');
    expect(checkRecording(folder, "ILI-1/triage.jsonl")).toEqual({
      ok: false,
      why: "ILI-1/triage.jsonl: it has no system init event",
    });
  });

  // A newer Claude Code writes state events such as active_goal before the init event.
  test("state events before the init event do not hide it", () => {
    const before = '{"type":"active_goal","value":null}\n{"type":"autocompact_state"}\n';
    record("ILI-1/triage.jsonl", `${before}${initLine("none")}`);
    expect(checkRecording(folder, "ILI-1/triage.jsonl").ok).toBe(true);
  });

  test("an init event after the session has started is refused", () => {
    record("ILI-1/triage.jsonl", `{"type":"assistant"}\n${initLine("none")}`);
    expect(checkRecording(folder, "ILI-1/triage.jsonl")).toEqual({
      ok: false,
      why: "ILI-1/triage.jsonl: a assistant event comes before the system init event",
    });
  });

  test("an edited file no longer matches its hash", () => {
    record("ILI-1/triage.jsonl", initLine("none"), "the bytes save-session saw");
    expect(checkRecording(folder, "ILI-1/triage.jsonl")).toEqual({
      ok: false,
      why: "ILI-1/triage.jsonl does not match its sha256 in manifest.json",
    });
  });

  test("a run made with an API key counts like one made on a plan", () => {
    record("ILI-1/triage.jsonl", initLine("ANTHROPIC_API_KEY"));
    expect(checkRecording(folder, "ILI-1/triage.jsonl").ok).toBe(true);
  });

  test("an init event with no key source is refused", () => {
    record("ILI-1/triage.jsonl", initLine(""));
    expect(checkRecording(folder, "ILI-1/triage.jsonl")).toEqual({
      ok: false,
      why: "ILI-1/triage.jsonl: the init event has no apiKeySource",
    });
  });

  test("a run made inside Claude Code's Linux session temp folder is refused", () => {
    const cwd = "/tmp/claude-0/s/1/scratchpad/runs/ILI-1";
    record("ILI-1/triage.jsonl", initLine("none", cwd));
    expect(checkRecording(folder, "ILI-1/triage.jsonl")).toEqual({
      ok: false,
      why: `ILI-1/triage.jsonl: it ran in ${cwd}, where Claude Code loads no project memory`,
    });
  });

  test("a run made inside Claude Code's Mac session temp folder is refused", () => {
    const cwd = "/private/tmp/claude-501/s/1/scratchpad/runs/ILI-1";
    record("ILI-1/triage.jsonl", initLine("none", cwd));
    expect(checkRecording(folder, "ILI-1/triage.jsonl")).toEqual({
      ok: false,
      why: `ILI-1/triage.jsonl: it ran in ${cwd}, where Claude Code loads no project memory`,
    });
  });

  test("a file missing from the manifest is refused", () => {
    record("ILI-1/triage.jsonl", initLine("none"));
    write(folder, "ILI-1/spec.jsonl", initLine("none"));
    expect(checkRecording(folder, "ILI-1/spec.jsonl")).toEqual({
      ok: false,
      why: "ILI-1/spec.jsonl is not listed in manifest.json",
    });
  });
});
