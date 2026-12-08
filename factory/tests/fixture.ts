// A small factory repo in a temp folder, built fresh for each test.
// Its verify script is real bash: GREEN when src/feature.txt says "ready", RED otherwise.
// The agent stages are a plain function the test passes in, so no test ever calls claude.
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { StageExecutor, StageRequest } from "../executors";
import { git } from "../git";
import type { RunEnd, RunOptions } from "../run";

export const TICKET = "ILI-900";
const TEMPLATES = join(import.meta.dir, "..", "templates");

const TICKET_TEXT = `---
id: ${TICKET}
title: Show a ready badge
type: feature
area: apps/web
---

# ${TICKET}: Show a ready badge

## Acceptance

- AC-1: The badge says ready
- AC-2: The badge is hidden for closed issues

## Non-goals

- No new colours
`;

const VERIFY_SCRIPT = `#!/usr/bin/env bash
if grep -q ready src/feature.txt 2>/dev/null; then
  echo "SDLC_GATES status=GREEN type=feature"
else
  echo "GATE fast-tests FAIL: src/feature.txt is not ready"
  echo "SDLC_GATES status=RED type=feature failed=fast-tests"
  exit 1
fi
`;

export const SPEC = `# Spec

## Acceptance

- AC-1: The badge says ready. Test: apps/web/src/badge.test.ts
- AC-2: Hidden for closed issues. Test: apps/web/src/badge.test.ts

## Non-goals

- No new colours

## Assumptions

- Closed means state done
`;

export function write(root: string, path: string, text: string): void {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

export function makeRepo(): string {
  const root = mkdtempSync(join(tmpdir(), "factory-test-"));
  cpSync(TEMPLATES, join(root, ".ai-sdlc"), { recursive: true });
  for (const agent of ["planner", "builder", "reviewer"]) {
    write(root, `.claude/agents/${agent}.md`, `---\nname: ${agent}\n---\nYou are the ${agent}.\n`);
  }
  write(root, ".claude/skills/triage/SKILL.md", "# Triage\n");
  write(root, ".claude/skills/grill-and-spec/SKILL.md", "# Grill and spec\n");
  write(root, `backlog/${TICKET}.md`, TICKET_TEXT);
  write(root, "verify/feature.sh", VERIFY_SCRIPT);
  write(root, ".gitignore", ".ai-sdlc/runs/\n");
  git(root, "init", "-q", "-b", "main");
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "base");
  git(root, "checkout", "-q", "-b", `factory/${TICKET}`);
  return root;
}

export const removeRepo = (root: string) => rmSync(root, { recursive: true, force: true });

export function commitFile(root: string, path: string, text: string): void {
  write(root, path, text);
  git(root, "add", path);
  git(root, "commit", "-q", "-m", `change ${path}`);
}

// What each build round writes to src/feature.txt. "ready" makes verify GREEN.
// spec replaces what the spec stage writes, for a run that must fail the spec check.
export type Script = { builds: string[]; reuseSession?: boolean; spec?: string };

function writeOutput(request: StageRequest, script: Script): void {
  const builds = script.builds;
  const id = request.stage.id;
  if (id === "triage") writeFileSync(request.outputFile, '{"type":"feature"}\n');
  if (id === "spec") writeFileSync(request.outputFile, script.spec ?? SPEC);
  if (id === "review") writeFileSync(request.outputFile, "No problems.\n\nVERDICT: clean\n");
  if (id !== "build") return;
  const text = builds[request.round - 1] ?? builds.at(-1) ?? "";
  commitFile(
    request.workDir,
    "apps/web/src/feature.ts",
    `export const round = ${request.round};\n`,
  );
  commitFile(request.workDir, "src/feature.txt", `${text}\n`);
  writeFileSync(request.outputFile, `built round ${request.round}\n`);
}

export function scriptedExecutor(script: Script, calls: StageRequest[] = []): StageExecutor {
  return async (request) => {
    calls.push(request);
    writeOutput(request, script);
    const sessionId = script.reuseSession ? "same-session" : `${request.stage.id}-${calls.length}`;
    return { sessionId };
  };
}

export function options(root: string, executor: StageExecutor): RunOptions {
  return {
    id: TICKET,
    configRoot: root,
    runsRoot: root,
    workDir: root,
    base: "main",
    mode: "live",
    executor,
    log: () => {},
  };
}

export const runFolder = (root: string) => join(root, ".ai-sdlc", "runs", TICKET);

export function stagesOf(end: RunEnd): string[] {
  const history = end.state?.history ?? [];
  return history.map((record) => `${record.stage}:${record.outcome}`);
}
