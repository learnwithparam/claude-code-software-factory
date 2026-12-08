// Checkpoint 04, Custom Skills and Slash Commands: the steps the factory repeats are skills
// with narrow tool grants, and a real /reproduce-bug run committed its red test before the fix.
import { join } from "node:path";
import { checkRecording, hashListed, readManifest } from "../factory/recordings";
import { has, holdoutPasses, type Rule, read } from "./lib/rule";

const SKILLS = ["triage", "grill-and-spec", "decompose-epic", "reproduce-bug"];
const RUN = "finished/recordings/skills/ILI-112";

type Front = {
  name?: string;
  description?: string;
  "argument-hint"?: string;
  "allowed-tools"?: string[] | string;
  "disable-model-invocation"?: boolean;
};

function skill(dir: string, name: string): { front: Front; body: string } | null {
  const text = read(dir, `.claude/skills/${name}/SKILL.md`);
  const match = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) return null;
  try {
    return { front: (Bun.YAML.parse(match[1] ?? "") ?? {}) as Front, body: match[2] ?? "" };
  } catch {
    return null;
  }
}

const allSkills = (dir: string) => SKILLS.map((name) => skill(dir, name));
// Claude Code takes the grant as a YAML list or as one comma line. Both count.
const tools = (front: Front): string[] => {
  const grant = front["allowed-tools"] ?? [];
  if (Array.isArray(grant)) return grant;
  return grant.split(/,\s*(?![^()]*\))/).map((tool) => tool.trim());
};

// Bare Bash, Bash(*) or a grant that starts with a wildcard lets the skill run anything.
const tooWide = (tool: string) => tool === "Bash" || /^Bash\(\s*\*/.test(tool);

// Each commit of a format-patch file, in order, with the files it changed.
function commits(patch: string): string[][] {
  const parts = patch.split(/^From [0-9a-f]{40} /m).slice(1);
  return parts.map((part) =>
    [...part.matchAll(/^diff --git a\/(\S+)/gm)].map((hit) => hit[1] ?? ""),
  );
}

// The skills a factory stage needs, from .ai-sdlc/workflows.json. Those run under dontAsk.
function stageSkills(dir: string): string[] {
  const text = read(dir, ".ai-sdlc/workflows.json");
  return [...text.matchAll(/\.claude\/skills\/([\w-]+)\/SKILL\.md/g)].map((hit) => hit[1] ?? "");
}

const rules: Rule[] = [
  {
    says: "each of the four skills has a SKILL.md with a name, description and argument hint",
    kind: "presence",
    test: (dir) =>
      SKILLS.every((name) => {
        const found = skill(dir, name);
        const front = found?.front;
        return front?.name === name && !!front.description && !!front["argument-hint"];
      }),
    tryNext: "Ask Claude to add the four skills from the lesson prompt, one folder each",
  },
  {
    says: "each description says what the skill does in the third person and when to use it",
    kind: "presence",
    test: (dir) =>
      allSkills(dir).every((found) => {
        const description = found?.front.description ?? "";
        const firstWord = description.split(" ")[0] ?? "";
        return (
          /^[A-Z][a-z]+s$/.test(firstWord) &&
          /\bUse (it )?(when|whenever|to|before|after)\b/.test(description)
        );
      }),
    tryNext: 'Start each description with a verb such as "Splits", then add "Use when ..."',
  },
  {
    says: "each skill takes its ticket id as $ARGUMENTS and reads the ticket with a ! command",
    kind: "presence",
    test: (dir) =>
      allSkills(dir).every(
        (found) => !!found && found.body.includes("!`cat backlog/$ARGUMENTS.md`"),
      ),
    tryNext: "Ask Claude to inject the ticket with !`cat backlog/$ARGUMENTS.md` in each skill",
  },
  {
    says: "each skill grants a short list of tools, and none grants bare Bash or Bash(*)",
    kind: "presence",
    test: (dir) =>
      allSkills(dir).every((found) => {
        const granted = found ? tools(found.front) : [];
        return granted.length > 0 && !granted.some(tooWide);
      }),
    tryNext: "Grant only the commands the skill runs, such as Bash(bun test *)",
  },
  {
    says: "a skill that can commit runs only when a person types it",
    kind: "presence",
    test: (dir) =>
      allSkills(dir).every((found) => {
        if (!found) return false;
        const commitsCode = tools(found.front).some((tool) => tool.startsWith("Bash(git commit"));
        return !commitsCode || found.front["disable-model-invocation"] === true;
      }),
    tryNext: "Add disable-model-invocation: true to reproduce-bug",
  },
  {
    says: `a real /reproduce-bug ILI-112 run is saved in ${RUN}, and each file matches its hash`,
    kind: "presence",
    test: (dir) => {
      const folder = join(dir, "finished/recordings");
      if (!has(dir, RUN) || !checkRecording(folder, "skills/ILI-112/reproduce-bug.jsonl").ok) {
        return false;
      }
      const saved = ["reproduce-bug.patch", "reproduce.md"].map((name) => `skills/ILI-112/${name}`);
      return saved.every((file) => hashListed(folder, file, readManifest(folder)) === null);
    },
    tryNext: "Run /reproduce-bug ILI-112, then save the run with bun run save-session --run",
  },
  {
    says: "in that run the commit that adds the test comes before the commit that changes src/",
    kind: "presence",
    test: (dir) => {
      const order = commits(read(dir, `${RUN}/reproduce-bug.patch`));
      const first = order[0] ?? [];
      const testFirst = first.length > 0 && first.every((file) => file.endsWith(".test.ts"));
      const touchesSource = (files: string[]) => files.some((file) => file.includes("/src/"));
      const fixLater = order.slice(1).some(touchesSource);
      return testFirst && fixLater;
    },
    tryNext: "Check that reproduce-bug commits the failing test on its own before the fix",
  },
  {
    says: "no skill a factory stage uses lists AskUserQuestion, which dontAsk always denies",
    kind: "presence",
    test: (dir) => {
      const names = stageSkills(dir);
      const found = names.map((name) => skill(dir, name));
      const asks = found.some((entry) => !entry || tools(entry.front).includes("AskUserQuestion"));
      return names.length > 0 && !asks;
    },
    tryNext: "Take AskUserQuestion out of grill-and-spec; ask the questions in plain text instead",
  },
  {
    says: "ILI-112 is fixed: its hidden tests pass",
    kind: "behavioral",
    test: (dir) => holdoutPasses(dir, "ILI-112"),
    tryNext: "Run /reproduce-bug ILI-112, then bun run holdout ILI-112",
  },
];

export default rules;
