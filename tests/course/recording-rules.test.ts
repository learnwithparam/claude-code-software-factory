// The recording rules read what a run did, not which words it printed. Each case takes a real
// saved stream, removes or changes the one event its rule needs, and the rule must then fail.
import { afterAll, expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parallelBuildProblem } from "../../checks/06-subagents";
import { stopGateBlockedThenPassed } from "../../checks/07-gates";
import { readTheDiff } from "../../checks/08-capstone";
import { checkRecording, writeLock } from "../../factory/recordings";

const AGAIN = "save the recording again with bun run save-session";
const ROOT = join(import.meta.dir, "..", "..");
const SAVED = join(ROOT, "finished/recordings");
const saved = (file: string) => readFileSync(join(SAVED, file), "utf8");
const without = (stream: string, marker: string) =>
  stream
    .split("\n")
    .filter((line) => !line.includes(marker))
    .join("\n");

const scratch = mkdtempSync(join(tmpdir(), "recording-rules-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

test("06: the run proves 3 parallel builders, and fails with one builder call removed", () => {
  const stream = saved("subagents/ILI-106/guided-run.jsonl");
  expect(parallelBuildProblem(stream)).toBe("");
  const builder = stream.match(
    /"type":"tool_use","id":"(toolu_\w+)","name":"Agent","input":\{"subagent_type":"builder"/,
  );
  expect(builder?.[1]).toBeTruthy();
  const tampered = without(stream, `"id":"${builder?.[1]}"`);
  expect(parallelBuildProblem(tampered)).toBe("no assistant message started 3 builders at once");
});

test("07: a Stop gate that blocked then passed holds; one that never blocked fails", () => {
  const hook = (exit: number) =>
    JSON.stringify({
      type: "system",
      subtype: "hook_response",
      hook_event: "Stop",
      exit_code: exit,
    });
  expect(stopGateBlockedThenPassed([hook(2), hook(0)].join("\n"))).toBe(true);
  expect(stopGateBlockedThenPassed([hook(0), hook(0)].join("\n"))).toBe(false);
  expect(stopGateBlockedThenPassed([hook(0), hook(2)].join("\n"))).toBe(false);
});

test("08: the saved review read change.diff, and fails with that Read removed", () => {
  const stream = saved("ILI-107/review.jsonl");
  expect(readTheDiff(stream)).toBe(true);
  const read = stream.match(
    /"id":"(toolu_\w+)","name":"Read","input":\{"file_path":"[^"]*\/change\.diff"/,
  );
  expect(read?.[1]).toBeTruthy();
  expect(readTheDiff(without(stream, `"id":"${read?.[1]}"`))).toBe(false);
});

test("08: a Read of change.diff that came back as an error does not count", () => {
  const stream = saved("ILI-107/review.jsonl");
  const read = stream.match(
    /"id":"(toolu_\w+)","name":"Read","input":\{"file_path":"[^"]*\/change\.diff"/,
  );
  const failed = stream
    .split("\n")
    .map((line) =>
      line.includes(`"tool_use_id":"${read?.[1]}"`)
        ? line.replace(
            `"tool_use_id":"${read?.[1]}"`,
            `"tool_use_id":"${read?.[1]}","is_error":true`,
          )
        : line,
    )
    .join("\n");
  expect(failed).not.toBe(stream);
  expect(readTheDiff(failed)).toBe(false);
});

test("a recording fails once docs/recordings.lock no longer matches the manifest", () => {
  const root = join(scratch, "lock");
  mkdirSync(join(root, "docs"), { recursive: true });
  cpSync(SAVED, join(root, "finished/recordings"), { recursive: true });
  const folder = join(root, "finished/recordings");
  writeLock(folder);
  expect(checkRecording(folder, "ILI-107/review.jsonl").ok).toBe(true);
  writeFileSync(join(root, "docs/recordings.lock"), "0".repeat(64));
  expect(checkRecording(folder, "ILI-107/review.jsonl")).toEqual({
    ok: false,
    why: `manifest.json does not match docs/recordings.lock: ${AGAIN}`,
  });
});
