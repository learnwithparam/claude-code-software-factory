// Checkpoint 06, Parallel Sub-Agents with Worktrees: a read-only planner and reviewer, builders
// that each run in their own worktree from HEAD, and a real run that started builders at once.
import { join } from "node:path";
import { checkRecording, hashListed, readManifest } from "../factory/recordings";
import { ROOT } from "../scripts/structure";
import { holdoutPasses, type Rule, read, readJson, run } from "./lib/rule";
import {
  type Event,
  events,
  type ToolCall,
  taskEnds,
  toolCalls,
  toolResults,
} from "./lib/transcript";

const RUN = "subagents/ILI-106";
const PORT = "subagents/ILI-104";
// The only files the adversarial tester may read: what the change should do, and the change.
const TESTER_INPUTS = ["spec.md", "diff.patch"];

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

const typeOf = (call: ToolCall) => String(call.input.subagent_type ?? "");

const TICKETS = ["ILI-106a", "ILI-106b", "ILI-106c"];
const ticketIn = (call: ToolCall) =>
  TICKETS.find((ticket) => String(call.input.description ?? "").includes(ticket)) ?? "";

// Where each tool call starts and where each background task ends, by event position.
function positions(list: Event[]) {
  const started = new Map<string, number>();
  const ended = new Map<string, number>();
  list.forEach((event, index) => {
    for (const call of toolCalls([event])) started.set(call.id, index);
    const done = event.type === "system" && event.subtype === "task_notification";
    if (done && event.status === "completed" && !ended.has(event.tool_use_id ?? "")) {
      ended.set(event.tool_use_id ?? "", index);
    }
  });
  return { started, ended };
}

type Saved = {
  stream: string;
  calls: ToolCall[];
  results: ReturnType<typeof toolResults>;
  ends: ReturnType<typeof taskEnds>;
  started: Map<string, number>;
  ended: Map<string, number>;
};

const agentCalls = (saved: Saved) => saved.calls.filter((call) => call.name === "Agent");
const outputOf = (saved: Saved, call: ToolCall) => saved.results.get(call.id)?.text ?? "";
const commandOf = (call: ToolCall) => String(call.input.command ?? "");

// One ticket's builder must finish in its own worktree, and a reviewer must call it clean.
function ticketProblem(saved: Saved, ticket: string): string {
  const agents = agentCalls(saved);
  const mine = (kind: string) =>
    agents.filter((call) => typeOf(call) === kind && ticketIn(call) === ticket);
  const builder = mine("builder")[0];
  if (!builder) return `no builder for ${ticket}`;
  if (!saved.ended.has(builder.id)) return `builder ${ticket} never finished`;
  const agentId = saved.results.get(builder.id)?.agentId ?? "?";
  if (!saved.stream.includes(`.claude/worktrees/agent-${agentId}`)) {
    return `builder ${ticket} names no worktree of its own`;
  }
  const verdict = (call: ToolCall) => saved.ends.get(call.id)?.summary ?? "";
  const clean = mine("reviewer").some((call) => /VERDICT:\W*clean/i.test(verdict(call)));
  return clean ? "" : `no clean reviewer verdict for ${ticket}`;
}

// 106a must finish before 106b and 106c start, and 106b and 106c must overlap.
function orderProblem(saved: Saved): string {
  const builder = (ticket: string) =>
    agentCalls(saved).find((call) => typeOf(call) === "builder" && ticketIn(call) === ticket);
  const startOf = (ticket: string) => saved.started.get(builder(ticket)?.id ?? "") ?? -1;
  const endOf = (ticket: string) => saved.ended.get(builder(ticket)?.id ?? "") ?? -1;
  const first = endOf("ILI-106a");
  if (startOf("ILI-106b") < first || startOf("ILI-106c") < first) {
    return "ILI-106b or ILI-106c started before ILI-106a finished";
  }
  const overlap =
    startOf("ILI-106b") < endOf("ILI-106c") && startOf("ILI-106c") < endOf("ILI-106b");
  return overlap ? "" : "ILI-106b and ILI-106c did not run at the same time";
}

// Both merges show in git log, a conflict went to the merge-resolver, and tests passed after.
function mergeProblem(saved: Saved): string {
  const bash = saved.calls.filter((call) => call.name === "Bash");
  const merges = bash.filter((call) => commandOf(call).includes("git merge "));
  const both = (text: string) => text.includes("Merge ILI-106b") && text.includes("Merge ILI-106c");
  if (!bash.some((call) => both(outputOf(saved, call)))) {
    return "no git log shows both the ILI-106b and ILI-106c merges";
  }
  const conflict = merges.some((call) => outputOf(saved, call).includes("CONFLICT"));
  const resolver = agentCalls(saved).find((call) => typeOf(call) === "merge-resolver");
  if (conflict && !saved.ended.has(resolver?.id ?? "")) {
    return "a merge had a conflict and no merge-resolver finished it";
  }
  const lastMerge = Math.max(...merges.map((call) => saved.started.get(call.id) ?? -1));
  const passed = (call: ToolCall) =>
    commandOf(call).includes("bun test") &&
    (saved.started.get(call.id) ?? -1) > lastMerge &&
    saved.results.get(call.id)?.isError === false &&
    /\b0 fail/.test(outputOf(saved, call));
  return bash.some(passed) ? "" : "no passing bun test after the last merge";
}

// What a saved ILI-106 run proves. Empty when it proves all of it, else the first thing missing:
// a builder per ticket that finished in its own worktree with a clean review, 106a done before
// 106b and 106c start, 106b and 106c running at the same time, both merged, and tests green after.
export function orderedBuildProblem(stream: string): string {
  const list = events(stream);
  const saved: Saved = {
    stream,
    calls: toolCalls(list),
    results: toolResults(list),
    ends: taskEnds(list),
    ...positions(list),
  };
  const problems = [...TICKETS.map((ticket) => ticketProblem(saved, ticket))];
  const first = problems.find(Boolean);
  if (first) return first;
  return orderProblem(saved) || mergeProblem(saved);
}

// What the saved port run proves about the adversarial tester. Empty when it proves all of it,
// else the first thing missing: one tester call, every file it read is the spec or the diff,
// it changed no file with Edit, it wrote at least one test file, and its call ended cleanly.
export function testerProblem(stream: string): string {
  const list = events(stream);
  const calls = toolCalls(list);
  const tester = calls.find(
    (call) => call.name === "Agent" && call.input.subagent_type === "adversarial-tester",
  );
  if (!tester) return "no adversarial-tester call";
  const own = calls.filter((call) => call.parentId === tester.id);
  const pathOf = (call: ToolCall) => String(call.input.file_path ?? "");
  const reads = own.filter((call) => call.name === "Read").map(pathOf);
  if (reads.length === 0) return "the tester read nothing";
  const stray = reads.find((path) => !TESTER_INPUTS.some((name) => path.endsWith(`/${name}`)));
  if (stray) return `the tester read ${stray}, not only the spec and the diff`;
  if (own.some((call) => call.name === "Edit")) return "the tester edited a file";
  const wrote = own.filter((call) => call.name === "Write").map(pathOf);
  if (!wrote.some((path) => /(^|\/)tests?\/|\.test\.ts$/.test(path)))
    return "the tester wrote no test";
  const result = toolResults(list).get(tester.id);
  return result && !result.isError ? "" : "the tester call has no clean result";
}

export const rules: Rule[] = [
  {
    says: "planner, builder and reviewer each have a name, a description and a tools line",
    kind: "presence",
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
    kind: "presence",
    test: (dir) => {
      const planner = agent(dir, "planner");
      const reviewer = agent(dir, "reviewer");
      return !!planner && !!reviewer && readOnly(planner.front) && readOnly(reviewer.front);
    },
    tryNext: "Take Edit, Write and Bash out of the planner and reviewer tools lines",
  },
  {
    says: "the reviewer ends with a verdict, and the builder runs in a worktree with a turn cap",
    kind: "presence",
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
    kind: "presence",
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
    kind: "presence",
    test: (dir) =>
      readJson<{ worktree?: { baseRef?: string } }>(dir, ".claude/settings.json")?.worktree
        ?.baseRef === "head",
    tryNext: 'Add "worktree": { "baseRef": "head" } to .claude/settings.json',
  },
  {
    says: "the merge-resolver merges and tests with no Write tool, and settings allow git merge",
    kind: "presence",
    test: (dir) => {
      const resolver = agent(dir, "merge-resolver");
      const tools = resolver ? toolList(resolver.front) : [];
      const allow =
        readJson<{ permissions?: { allow?: string[] } }>(dir, ".claude/settings.json")?.permissions
          ?.allow ?? [];
      const merges = allow.some((rule) => allows(rule, "git merge --no-ff x"));
      const tests = resolver?.body.includes("bun test") ?? false;
      return tools.includes("Edit") && !tools.includes("Write") && merges && tests;
    },
    tryNext: "Ask Claude for .claude/agents/merge-resolver.md and allow Bash(git merge *)",
  },
  {
    says: "the adversarial tester has no Edit tool and writes only new test files",
    kind: "presence",
    test: (dir) => {
      const tester = agent(dir, "adversarial-tester");
      const tools = tester ? toolList(tester.front) : [];
      const onlyNew = tester?.body.includes("Write only new test files") ?? false;
      return tools.includes("Write") && !tools.includes("Edit") && onlyNew;
    },
    tryNext: "Ask Claude for .claude/agents/adversarial-tester.md with no Edit tool",
  },
  {
    says: ".worktreeinclude names no env file and the builder installs first",
    kind: "presence",
    test: (dir) => {
      const include = read(dir, ".worktreeinclude");
      if (include === null) return false;
      const isListed = (line: string) => line.trim() !== "" && !line.startsWith("#");
      const listed = include.split("\n").filter(isListed);
      const safe = listed.every((line) => !line.includes(".env"));
      const builder = agent(dir, "builder")?.body ?? "";
      const steps = builder.split(/\n1\. /)[1] ?? "";
      return safe && steps.startsWith("Run `bun install");
    },
    tryNext:
      "Add a .worktreeinclude with no env file, and make bun install the builder's first step",
  },
  {
    says: "106a built first, then 106b and 106c at once, both merged, tests green",
    kind: "behavioral",
    test: (dir) => {
      const folder = join(dir, "finished/recordings");
      if (!checkRecording(folder, `${RUN}/ordered-run.jsonl`).ok) return false;
      return orderedBuildProblem(read(dir, `finished/recordings/${RUN}/ordered-run.jsonl`)) === "";
    },
    tryNext: "Run the ordered ILI-106 prompt in a fresh session, then save the run",
  },
  {
    says: "the engine has filter and parity is 1000/1000",
    kind: "behavioral",
    test: (dir) => {
      const parity = run(dir, [
        "bun",
        join(ROOT, "scripts/parity.ts"),
        "filter",
        "--count",
        "1000",
        "--seed",
        "20261212",
        "--root",
        dir,
      ]);
      return parity.code === 0 && parity.output.includes("PARITY filter 1000/1000");
    },
    tryNext:
      "Run the ILI-104 port prompt: a builder ports packages/filter to crates/ilinear-engine",
  },
  {
    says: `the ILI-104 run's adversarial tester read only the spec and the diff, and wrote tests`,
    kind: "behavioral",
    test: (dir) => {
      const folder = join(dir, "finished/recordings");
      if (!checkRecording(folder, `${PORT}/port-run.jsonl`).ok) return false;
      const manifest = readManifest(folder);
      const inputs = TESTER_INPUTS.map((name) => hashListed(folder, `${PORT}/${name}`, manifest));
      if (inputs.some(Boolean)) return false;
      return testerProblem(read(dir, `finished/recordings/${PORT}/port-run.jsonl`)) === "";
    },
    tryNext: "Run the ILI-104 port prompt with the adversarial tester, then save the run",
  },
  {
    says: "ILI-106 is fixed: its hidden tests pass",
    kind: "behavioral",
    test: (dir) => holdoutPasses(dir, "ILI-106"),
    tryNext: "Run the ILI-106 prompt: 106a first, then 106b and 106c at once",
  },
];

export default rules;
