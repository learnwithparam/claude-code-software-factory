// Replay: a run saved by saveRun() plays back in a fresh repo with no model.
// The "live" run here is the scripted executor plus the transcript and patch a live run keeps.
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { REPLAYS } from "../config";
import { replayExecutor, type StageExecutor, savePatch } from "../executors";
import { headSha } from "../git";
import { readManifest, saveRun } from "../recordings";
import { runTicket } from "../run";
import {
  makeRepo,
  options,
  removeRepo,
  runFolder,
  scriptedExecutor,
  stagesOf,
  TICKET,
} from "./fixture";

let recorded = "";
let replayed = "";
let recordings = "";
beforeEach(() => {
  recorded = makeRepo();
  replayed = makeRepo();
  recordings = mkdtempSync(join(tmpdir(), "factory-saved-"));
});
afterEach(() => {
  for (const folder of [recorded, replayed, recordings]) removeRepo(folder);
});

function initLine(sessionId: string): string {
  const event = {
    type: "system",
    subtype: "init",
    claude_code_version: "2.3.0",
    session_id: sessionId,
    apiKeySource: "none",
  };
  return `${JSON.stringify(event)}\n`;
}

// Keeps what liveExecutor keeps: the transcript and the patch of any commits.
function keepingTranscripts(inner: StageExecutor): StageExecutor {
  return async (request) => {
    const before = headSha(request.workDir);
    const result = await inner(request);
    mkdirSync(dirname(request.transcriptFile), { recursive: true });
    writeFileSync(request.transcriptFile, initLine(result.sessionId ?? ""));
    savePatch(request, before);
    return result;
  };
}

async function recordRun(): Promise<void> {
  const executor = keepingTranscripts(scriptedExecutor({ builds: ["not yet", "ready"] }));
  const end = await runTicket({ ...options(recorded, executor), approve: ["plan-approval"] });
  expect(end.state?.state).toBe("draft_pr");
  saveRun(runFolder(recorded), recordings, TICKET);
}

const replayOptions = () => ({
  ...options(replayed, replayExecutor(recordings)),
  mode: "replay" as const,
  approve: ["plan-approval" as const],
});

describe("replay", () => {
  test("a saved run replays to draft_pr and rebuilds the same code", async () => {
    await recordRun();
    const listed = readManifest(recordings).map((entry) => entry.file);
    expect(listed).toContain(`${TICKET}/round2/build.jsonl`);
    expect(listed).toContain(`${TICKET}/round2/build.patch`);
    const end = await runTicket(replayOptions());
    expect(end.line).toBe(`factory: ${TICKET} reached draft_pr (.ai-sdlc/runs/${TICKET})`);
    expect(stagesOf(end)).toContain("verify:red");
    const built = readFileSync(join(replayed, "src/feature.txt"), "utf8");
    expect(built).toBe("ready\n");
  });

  test("a replay in its own folder leaves a live run of the same ticket alone", async () => {
    await recordRun();
    const live = join(runFolder(replayed), "spec.md");
    mkdirSync(dirname(live), { recursive: true });
    writeFileSync(live, "## Acceptance\n");
    const end = await runTicket({ ...replayOptions(), runsFolder: REPLAYS, fresh: true });
    expect(end.line).toBe(`factory: ${TICKET} reached draft_pr (${REPLAYS}/${TICKET})`);
    expect(readFileSync(live, "utf8")).toBe("## Acceptance\n");
  });

  test("an edited transcript stops the replay", async () => {
    await recordRun();
    appendFileSync(join(recordings, TICKET, "spec.jsonl"), '{"type":"assistant"}\n');
    const end = await runTicket(replayOptions());
    expect(end.state?.state).toBe("needs_human");
    expect(end.state?.reason).toBe(
      `${TICKET}/spec.jsonl does not match its sha256 in manifest.json`,
    );
  });

  test("a patch the manifest lists but that is missing stops the replay", async () => {
    await recordRun();
    rmSync(join(recordings, TICKET, "round2", "build.patch"));
    const end = await runTicket(replayOptions());
    expect(end.state?.state).toBe("needs_human");
    expect(end.state?.reason).toBe(
      `${TICKET}/round2/build.patch is listed in the manifest but missing`,
    );
  });

  test("a ticket with no recording stops at the first agent stage", async () => {
    const end = await runTicket(replayOptions());
    expect(end.state?.stage).toBe("triage");
    expect(end.state?.reason).toBe(`no recording ${TICKET}/triage.jsonl`);
  });
});
