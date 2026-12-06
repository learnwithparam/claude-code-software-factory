// Checkpoint 06, Parallel Sub-Agents with Worktrees: a read-only planner and reviewer, builders
// that each run in their own worktree from HEAD, and a real run that started builders at once.
import { type Rule, read, readJson } from "./lib/rule";

// A builder runs in the background and cannot ask, so these must be allowed before it starts.
const BUILDER_COMMANDS = [
  "bun install --frozen-lockfile",
  "bun test ./x",
  "bun run check",
  "git commit -m x",
];

// Bash(bun test *) allows "bun test ./x"; a trailing " *" also allows the bare command.
const allows = (rule: string, command: string) => {
  const inner = rule.match(/^Bash\((.*)\)$/)?.[1];
  if (!inner) return false;
  if (!inner.endsWith(" *")) return inner === command;
  const stem = inner.slice(0, -2);
  return command === stem || command.startsWith(`${stem} `);
};

type Front = {
  name?: string;
  description?: string;
  tools?: string;
  isolation?: string;
  maxTurns?: number;
};

function agent(dir: string, name: string): { front: Front; body: string } | null {
  const text = read(dir, `.claude/agents/${name}.md`);
  const match = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) return null;
  try {
    return { front: (Bun.YAML.parse(match[1] ?? "") ?? {}) as Front, body: match[2] ?? "" };
  } catch {
    return null;
  }
}

// The factory passes `tools` to --allowedTools, so it must stay one comma-separated line.
const toolList = (front: Front) =>
  typeof front.tools === "string" ? front.tools.split(",").map((tool) => tool.trim()) : [];

const READ_ONLY = ["Read", "Grep", "Glob"];
const readOnly = (front: Front) => {
  const tools = toolList(front);
  return tools.length > 0 && tools.every((tool) => READ_ONLY.includes(tool));
};

export const rules: Rule[] = [
  {
    says: "planner, builder and reviewer each have a name, a description and a tools line",
    test: (dir) =>
      ["planner", "builder", "reviewer"].every((name) => {
        const found = agent(dir, name);
        const tools = found ? toolList(found.front) : [];
        return found?.front.name === name && !!found.front.description && tools.length > 0;
      }),
    tryNext: "Ask Claude for planner, builder and reviewer in .claude/agents/ with name and tools",
  },
  {
    says: "the planner and reviewer can only read: their tools are Read, Grep and Glob",
    test: (dir) => {
      const planner = agent(dir, "planner");
      const reviewer = agent(dir, "reviewer");
      return !!planner && !!reviewer && readOnly(planner.front) && readOnly(reviewer.front);
    },
    tryNext: "Take Edit, Write and Bash out of the planner and reviewer tools lines",
  },
  {
    says: "the reviewer ends with a verdict, and the builder runs in a worktree with a turn cap",
    test: (dir) => {
      const reviewer = agent(dir, "reviewer");
      const builder = agent(dir, "builder");
      const verdict = reviewer?.body.includes("VERDICT: clean") ?? false;
      const turns = typeof builder?.front.maxTurns === "number" && builder.front.maxTurns > 0;
      return verdict && builder?.front.isolation === "worktree" && turns;
    },
    tryNext:
      "Give builder.md isolation: worktree and maxTurns; end reviewer.md with a VERDICT line",
  },
  {
    says: "settings.json allows what a background builder runs: install, test, check, commit",
    test: (dir) => {
      const allow =
        readJson<{ permissions?: { allow?: string[] } }>(dir, ".claude/settings.json")?.permissions
          ?.allow ?? [];
      return BUILDER_COMMANDS.every((command) => allow.some((rule) => allows(rule, command)));
    },
    tryNext:
      "Add Bash(bun test *), Bash(bun run check *) and Bash(git commit *) to permissions.allow",
  },
  {
    says: 'settings.json sets worktree.baseRef to "head", so builders start from this commit',
    test: (dir) =>
      readJson<{ worktree?: { baseRef?: string } }>(dir, ".claude/settings.json")?.worktree
        ?.baseRef === "head",
    tryNext: 'Add "worktree": { "baseRef": "head" } to .claude/settings.json',
  },
];

export default rules;
