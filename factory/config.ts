// Reads a factory from a repo folder: the three .ai-sdlc files, the ticket, and the pieces each
// stage needs. findMissing() walks the stages in order and names the first thing that is not there,
// so `bin/factory run` at any checkpoint says exactly where the factory ends today.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  type Gates,
  type Governance,
  gateSetFor,
  type Parsed,
  parseGates,
  parseGovernance,
  parseWorkflow,
  type Stage,
  type Workflow,
} from "./schema";

export const WORKFLOWS = ".ai-sdlc/workflows.json";
export const GOVERNANCE = ".ai-sdlc/governance.json";
export const GATES = ".ai-sdlc/gates.json";
export const RUNS = ".ai-sdlc/runs";
// A replay keeps its run folder here, so it never wipes a live run of the same ticket.
export const REPLAYS = ".ai-sdlc/replays";

// blockedBy names tickets that must reach a PR first, from a blocked_by: line in the frontmatter.
export type Ticket = {
  id: string;
  title: string;
  type: string;
  text: string;
  acs: string[];
  blockedBy: string[];
};

export function readJsonFile(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"));
}

// Reads and checks one config file. A missing file and a broken file give different words.
function load<T>(root: string, file: string, parse: (raw: unknown) => Parsed<T>): Parsed<T> {
  const path = join(root, file);
  if (!existsSync(path)) return { ok: false, why: `no ${file}` };
  let raw: unknown;
  try {
    raw = readJsonFile(path);
  } catch {
    return { ok: false, why: `${file} is not valid JSON` };
  }
  const parsed = parse(raw);
  if (!parsed.ok) return { ok: false, why: `${file}: ${parsed.why}` };
  return parsed;
}

export const loadWorkflow = (root: string) => load<Workflow>(root, WORKFLOWS, parseWorkflow);
export const loadGovernance = (root: string) => load<Governance>(root, GOVERNANCE, parseGovernance);
export const loadGates = (root: string) => load<Gates>(root, GATES, parseGates);

function frontmatterValue(text: string, key: string): string {
  const match = text.match(new RegExp(`^${key}:\\s*(.+)$`, "m"));
  return match?.[1]?.trim() ?? "";
}

export function parseTicket(text: string): Ticket {
  const acs = [...text.matchAll(/^- (AC-\d+):/gm)].map((match) => match[1]);
  return {
    id: frontmatterValue(text, "id"),
    title: frontmatterValue(text, "title"),
    type: frontmatterValue(text, "type"),
    text,
    acs,
    blockedBy: frontmatterValue(text, "blocked_by")
      .split(/[\s,]+/)
      .filter(Boolean),
  };
}

export function loadTicket(root: string, id: string): Parsed<Ticket> {
  const file = `backlog/${id}.md`;
  const path = join(root, file);
  if (!existsSync(path)) return { ok: false, why: `no ${file}` };
  return { ok: true, value: parseTicket(readFileSync(path, "utf8")) };
}

export type Factory = {
  workflow: Workflow;
  governance: Governance;
  gates: Gates | null;
  ticket: Ticket;
};
export type Missing = { stage: string; why: string };

// The files one stage needs, with {type} filled from the ticket.
export function stageNeeds(stage: Stage, ticket: Ticket): string[] {
  const needs = stage.needs.map((need) => need.replaceAll("{type}", ticket.type));
  if (stage.agent) needs.unshift(`.claude/agents/${stage.agent}.md`);
  return [...new Set(needs)];
}

function verifyMissing(root: string, ticket: Ticket, gates: Parsed<Gates>): string | null {
  if (!gates.ok) return gates.why;
  const entry = gateSetFor(gates.value, ticket.type);
  if (!entry) return `${GATES} has no "${ticket.type}" type`;
  if (!existsSync(join(root, entry.script))) return `no ${entry.script}`;
  return null;
}

function stageMissing(root: string, stage: Stage, factory: Omit<Factory, "gates">): string | null {
  for (const need of stageNeeds(stage, factory.ticket)) {
    if (!existsSync(join(root, need))) return `no ${need}`;
  }
  if (stage.kind !== "verify") return null;
  return verifyMissing(root, factory.ticket, loadGates(root));
}

// Loads everything and stops at the first missing piece, naming the stage it belongs to.
export function loadFactory(root: string, id: string): Parsed<Factory> | Missing {
  const workflow = loadWorkflow(root);
  if (!workflow.ok) return { stage: "blueprint", why: workflow.why };
  const governance = loadGovernance(root);
  if (!governance.ok) return { stage: "blueprint", why: governance.why };
  const ticket = loadTicket(root, id);
  if (!ticket.ok) return { stage: workflow.value.stages[0].id, why: ticket.why };
  if (ticket.value.type === "epic") {
    const why = `an epic is never built: split ${ticket.value.id} into features`;
    return { stage: workflow.value.stages[0].id, why };
  }
  const base = { workflow: workflow.value, governance: governance.value, ticket: ticket.value };
  for (const stage of workflow.value.stages) {
    const why = stageMissing(root, stage, base);
    if (why) return { stage: stage.id, why };
  }
  const gates = loadGates(root);
  return { ok: true, value: { ...base, gates: gates.ok ? gates.value : null } };
}

export const isMissing = (loaded: Parsed<Factory> | Missing): loaded is Missing =>
  "stage" in loaded;
