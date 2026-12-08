// The verify stage is never a model. It runs the real verify script that gates.json names for the
// ticket's change type, reads its one SDLC_GATES line, and saves evidence.json: GREEN or RED, the
// gate that failed, the commit it ran on, and the files that commit changed.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { changedFiles, gitText, headSha, runCommand } from "./git";
import { type Gates, gateSetFor } from "./schema";

export type Evidence = {
  ticket: string;
  type: string;
  status: "GREEN" | "RED";
  failed: string;
  gates: string[];
  script: string;
  line: string;
  base: string;
  head: string;
  files: string[];
  at: string;
};

const GATE_LINE = /SDLC_GATES\s+status=(GREEN|RED)(?:\s+type=(\S+))?(?:\s+failed=(\S*))?/;

export function readGateLine(output: string): {
  status: "GREEN" | "RED";
  failed: string;
  line: string;
} {
  const lines = output.split("\n").filter((line) => GATE_LINE.test(line));
  const line = lines.at(-1);
  if (!line) return { status: "RED", failed: "no SDLC_GATES line", line: "" };
  const match = line.match(GATE_LINE);
  const status = match?.[1] === "GREEN" ? "GREEN" : "RED";
  return { status, failed: match?.[3] ?? "", line: line.trim() };
}

// The verify stage saves every gate's output here, next to evidence.json.
export const VERIFY_LOG = "verify.log";

export type VerifyRequest = {
  workDir: string;
  ticket: { id: string; type: string };
  gates: Gates;
  base: string;
  // Where the full gate output goes, so a RED says why and not only which gate.
  logFile?: string;
};

export function runVerify(request: VerifyRequest): Evidence {
  const entry = gateSetFor(request.gates, request.ticket.type);
  if (!entry) throw new Error(`gates.json has no "${request.ticket.type}" type`);
  const ran = runCommand(
    ["bash", join(request.workDir, entry.script), request.ticket.id],
    request.workDir,
    {
      FACTORY_TICKET: request.ticket.id,
      FACTORY_TYPE: request.ticket.type,
    },
  );
  if (request.logFile) {
    mkdirSync(dirname(request.logFile), { recursive: true });
    writeFileSync(request.logFile, ran.output);
  }
  const gateLine = readGateLine(ran.output);
  const status = ran.code === 0 ? gateLine.status : "RED";
  const failed = status === "RED" && !gateLine.failed ? `exit ${ran.code}` : gateLine.failed;
  const base = gitText(request.workDir, "merge-base", request.base, "HEAD") || request.base;
  const head = headSha(request.workDir);
  return {
    ticket: request.ticket.id,
    type: request.ticket.type,
    status,
    failed: status === "GREEN" ? "" : failed,
    gates: entry.gates,
    script: entry.script,
    line: gateLine.line,
    base,
    head,
    files: changedFiles(request.workDir, base, head),
    at: new Date().toISOString(),
  };
}
