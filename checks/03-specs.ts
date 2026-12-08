// Checkpoint 03, Agent-Readable Specs and Plans: a machine can reject a weak spec before any code
// is written, the factory parks on one, and the ILI-106 epic is cut into tickets that ship alone.
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { has, holdoutFailsOnAc, type Rule, read, run, runMainTest } from "./lib/rule";

const BROKEN = "fixtures/specs/broken-spec.md";
const SPEC = ".ai-sdlc/runs/ILI-105/spec.md";
const SCENARIOS = "holdout/ILI-105/scenarios.md";

const acsOf = (ticket: string) => [...ticket.matchAll(/^- (AC-\d+):/gm)].map((match) => match[1]);

function checkSpec(dir: string, spec: string) {
  return run(dir, ["bun", "factory/check-spec.ts", spec, "backlog/ILI-105.md"]);
}

function children(dir: string): string[] {
  if (!has(dir, "backlog")) return [];
  const names = readdirSync(join(dir, "backlog")).filter((name) => /^ILI-106[a-z]\.md$/.test(name));
  return names.map((name) => read(dir, `backlog/${name}`));
}

// A child is a feature of ILI-106 that shares its holdout and says which epic AC it covers.
function childIsSound(child: string): boolean {
  // Each child names its own hidden tests: holdout/<child id>/, shipped with the course.
  const id = child.match(/^id: (ILI-106[a-z])$/m)?.[1];
  const ownHoldout = id !== undefined && child.includes(`\nholdout: holdout/${id}/\n`);
  const shape = /^parent: ILI-106$/m.test(child) && ownHoldout;
  return shape && !/^type: epic$/m.test(child) && acsOf(child).length > 0;
}

function coveredAcs(child: string): string[] {
  const line = child.match(/^Covers ILI-106 (.+)$/m)?.[1] ?? "";
  return [...line.matchAll(/AC-\d+/g)].map((match) => match[0]);
}

// Each AC of the ticket has its own heading with a Given, a When and a Then under it.
function scenarioFor(text: string, criterion: string): boolean {
  const section = text.split(new RegExp(`^## ${criterion}\\b.*$`, "m"))[1]?.split(/^## /m)[0];
  if (!section) return false;
  return ["Given", "When", "Then"].every((word) => section.includes(`- ${word} `));
}

const rules: Rule[] = [
  {
    says: `bun run check-spec rejects ${BROKEN} and names "AC-2 names no test"`,
    kind: "behavioral",
    test: (dir) => {
      const result = checkSpec(dir, BROKEN);
      return result.code === 1 && result.output.includes("AC-2 names no test");
    },
    tryNext:
      "Ask Claude to build factory/spec.ts and the check-spec command from the lesson prompt",
  },
  {
    says: `the ILI-105 spec passes check-spec: ${SPEC}`,
    kind: "behavioral",
    test: (dir) => has(dir, SPEC) && checkSpec(dir, SPEC).code === 0,
    tryNext: "Run bun run check-spec on the spec and give Claude each problem it prints",
  },
  {
    says: "the factory parks a run whose spec names no test, before any build",
    kind: "behavioral",
    test: (dir) => {
      const filter = ["-t", "spec with a missing test"];
      return runMainTest(dir, "factory/tests/run.test.ts", 1, filter);
    },
    tryNext: "Ask Claude to call checkSpec in factory/run.ts right after the spec stage",
  },
  {
    says: "ILI-106 is split into feature tickets with their own holdouts, covering every epic AC",
    kind: "presence",
    test: (dir) => {
      const kids = children(dir);
      const epic = acsOf(read(dir, "backlog/ILI-106.md"));
      const covered = new Set(kids.flatMap(coveredAcs));
      const allCovered = epic.length > 0 && epic.every((criterion) => covered.has(criterion));
      return kids.length >= 2 && kids.every(childIsSound) && allCovered;
    },
    tryNext:
      "Each child needs parent: ILI-106, holdout: holdout/<its own id>/ and a Covers ILI-106 line",
  },
  {
    says: "ILI-106b and ILI-106c are blocked by ILI-106a, and the factory waits for its PR",
    kind: "behavioral",
    test: (dir) => {
      const blocked = ["b", "c"].every((letter) =>
        /^blocked_by: ILI-106a$/m.test(read(dir, `backlog/ILI-106${letter}.md`)),
      );
      return blocked && runMainTest(dir, "factory/tests/blocked.test.ts", 2);
    },
    tryNext: "Add blocked_by: ILI-106a to ILI-106b and ILI-106c, then ask Claude to honor it",
  },
  {
    // The plan gate itself ships with the factory. What 03 adds is that the gate only sees a checked spec.
    says: "the factory checks the spec, then parks at plan-approval until a human runs --approve plan",
    kind: "behavioral",
    test: (dir) => {
      const filter = [
        "-t",
        "the plan gate pauses the run until --approve plan|spec with a missing test",
      ];
      return runMainTest(dir, "factory/tests/run.test.ts", 2, filter);
    },
    tryNext: "Ask Claude to stop the factory after spec until bun run factory <ID> --approve plan",
  },
  {
    // Check step 38 proves the reference patch turns these same tests green on the start tree.
    says: "with its spec written, ILI-105 still fails its hidden tests here, for a named AC",
    kind: "behavioral",
    test: (dir) => has(dir, SPEC) && holdoutFailsOnAc(dir, "ILI-105"),
    tryNext: "Write the ILI-105 spec first; the inbox is built from it in a later ticket run",
  },
  {
    says: `${SCENARIOS} has a Given, When and Then for every ILI-105 AC`,
    kind: "presence",
    test: (dir) => {
      const text = read(dir, SCENARIOS);
      const wanted = acsOf(read(dir, "backlog/ILI-105.md"));
      return wanted.length > 0 && wanted.every((criterion) => scenarioFor(text, criterion));
    },
    tryNext: "The product owner writes one ## heading per AC with Given, When and Then lines",
  },
];

export default rules;
