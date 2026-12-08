// bun run walk: proves every checkpoint tag is honest, one rule at a time.
// For tag checkpoint/NN, every rule in main's checks/NN must pass on the tag, and must fail on
// the tag before it. At least one of those failures must come from a behavioral rule, so a tag
// cannot hold on new files alone. A rule that crashes is an ERROR; on the tag before, it counts
// as a failure only when its message names a file that NN adds.
// Without --write the walk also compares its page with docs/checkpoint-walk.md and fails on any
// difference. --write saves the page. Trees come from `git archive`, so your work folder
// never moves.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "./structure";
import { exportTree } from "./tree-copy";
import { checkNumbers, type Outcome, verify } from "./verify";

export const WALK_DOC = join(ROOT, "docs", "checkpoint-walk.md");

function git(args: string[]): string {
  const result = Bun.spawnSync(["git", ...args], { cwd: ROOT, stdout: "pipe", stderr: "pipe" });
  return result.stdout.toString().trim();
}

type RuleRow = Outcome & { before: Outcome | null; failsBefore: boolean };
type TagRow = {
  tag: string;
  tree: string;
  date: string;
  rules: RuleRow[];
  stop: string;
  holds: boolean;
};

const numberOf = (tag: string) => tag.split("/")[1]?.slice(0, 2) ?? "";

function giveTags(dir: string, tag: string): void {
  for (const command of [
    ["git", "init", "-q", "-b", "main"],
    ["git", "fetch", "-q", "--no-tags", ROOT, "refs/tags/checkpoint/*:refs/tags/checkpoint/*"],
    // HEAD and the index point at the tag, so git knows which files are tracked. The guard's
    // test lock asks git, and it fails closed in a repo that tracks nothing.
    ["git", "update-ref", "refs/heads/main", `refs/tags/${tag}^{commit}`],
    ["git", "read-tree", "HEAD"],
  ]) {
    const result = Bun.spawnSync(command, { cwd: dir, stdout: "pipe", stderr: "pipe" });
    if (result.exitCode !== 0) throw new Error(`${command.join(" ")}: ${result.stderr.toString()}`);
  }
}

// Where a replay of ILI-107 ends in this tree: a stage name, draft_pr, or what went wrong.
function replayStop(dir: string): string {
  if (!existsSync(join(dir, "bin", "factory"))) return "no factory";
  const replay = Bun.spawnSync(["bun", "bin/factory", "run", "ILI-107", "--replay"], {
    cwd: dir,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, CI: "1" },
  });
  const output = `${replay.stdout.toString()}${replay.stderr.toString()}`.trim();
  const last = output.split("\n").at(-1) ?? "";
  if (/^factory: ILI-107 reached draft_pr/.test(last)) return "draft_pr";
  return last.match(/^stopped at ([a-z][a-z0-9-]*): /)?.[1] ?? "crash";
}

// Did the rule fail on the tag before? A crash counts only when it names a file NN adds.
function failedBefore(before: Outcome | null, added: string[]): boolean {
  if (!before) return true;
  if (before.result === "fail") return true;
  if (before.result === "error") return added.some((file) => before.error?.includes(file));
  return false;
}

async function walkTag(tag: string, previous: string | undefined, trees: Map<string, string>) {
  const number = numberOf(tag);
  const own = await verify(number, trees.get(tag) ?? "", false);
  const prior = previous ? await verify(number, trees.get(previous) ?? "", false) : null;
  const added = previous
    ? git(["diff", "--name-only", "--diff-filter=A", previous, tag]).split("\n").filter(Boolean)
    : [];
  const rules: RuleRow[] = own.outcomes.map((outcome, index) => {
    const before = prior?.outcomes[index] ?? null;
    return { ...outcome, before, failsBefore: failedBefore(before, added) };
  });
  const passesAt = rules.every((rule) => rule.result === "pass");
  const failsBefore = rules.every((rule) => rule.failsBefore);
  const behavioral =
    !previous || rules.some((rule) => rule.failsBefore && rule.kind === "behavioral");
  return {
    tag,
    tree: git(["rev-parse", "--short=12", `${tag}^{tree}`]),
    date: git(["log", "-1", "--format=%cs", tag]),
    rules,
    stop: replayStop(trees.get(tag) ?? ""),
    holds: passesAt && failsBefore && behavioral,
  };
}

export async function walk(): Promise<TagRow[]> {
  const tags = git(["tag", "--list", "checkpoint/*"]).split("\n").filter(Boolean).sort();
  if (tags.length === 0) throw new Error("no checkpoint tags: fetch them with git fetch --tags");
  const tagged = new Set(tags.map(numberOf));
  const untagged = checkNumbers().filter((number) => !tagged.has(number));
  if (untagged.length > 0) throw new Error(`checks/${untagged.join(", ")} have no checkpoint tag`);
  const numbers = new Set(checkNumbers());
  for (const tag of tags) {
    if (!numbers.has(numberOf(tag))) throw new Error(`${tag} has no checks/${numberOf(tag)}-*.ts`);
  }
  const scratch = mkdtempSync(join(tmpdir(), "checkpoint-walk-"));
  try {
    const trees = new Map<string, string>();
    for (const tag of tags) {
      const dir = join(scratch, tag.replace("/", "-"));
      mkdirSync(dir, { recursive: true });
      exportTree(tag, dir);
      // A learner's clone has the checkpoint tags, and the replay's tests export older ones.
      giveTags(dir, tag);
      trees.set(tag, dir);
    }
    const rows: TagRow[] = [];
    for (const [index, tag] of tags.entries())
      rows.push(await walkTag(tag, tags[index - 1], trees));
    return rows;
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

const word = (outcome: Outcome | null) => (outcome ? outcome.result.toUpperCase() : "-");
const count = (rows: RuleRow[], ok: (row: RuleRow) => boolean) =>
  `${rows.filter(ok).length}/${rows.length}`;

export function page(rows: TagRow[]): string {
  const table = [
    [
      "",
      "Tag",
      "Tree",
      "Date",
      "Rules failing before",
      "Rules passing at",
      "Replay stops at",
      "Holds",
      "",
    ]
      .join(" | ")
      .trim(),
    "|---|---|---|---|---|---|---|",
    ...rows.map((row, index) =>
      [
        "",
        row.tag,
        row.tree,
        row.date,
        index === 0 ? "-" : count(row.rules, (rule) => rule.failsBefore),
        count(row.rules, (rule) => rule.result === "pass"),
        row.stop,
        row.holds ? "yes" : "NO",
        "",
      ]
        .join(" | ")
        .trim(),
    ),
  ].join("\n");
  const details = rows.map((row) =>
    [
      `### ${row.tag}`,
      "",
      ...row.rules.map(
        (rule) => `- ${rule.kind}, before ${word(rule.before)}, at ${word(rule)}: ${rule.says}`,
      ),
    ].join("\n"),
  );
  const good = rows.filter((row) => row.holds).length;
  const intro = [
    "Written by `bun run walk --write`. Every rule of a lesson must fail on the tag before",
    "and pass on its own tag. At least one of those failures must come from a behavioral rule.",
    "The date is the tag's commit date.",
  ].join(" ");
  const summary = `${good}/${rows.length} tags hold, rule by rule`;
  const sections = ["# Checkpoint walk", intro, table, summary, "## Each rule", ...details];
  return `${sections.join("\n\n")}\n`;
}

// Each line that differs between the saved page and this walk, so you can see what changed.
export function differentLines(saved: string, walked: string): string[] {
  const before = saved.split("\n");
  const after = walked.split("\n");
  const changed: string[] = [];
  for (let index = 0; index < Math.max(before.length, after.length); index++) {
    if (before[index] === after[index]) continue;
    changed.push(`line ${index + 1}: saved   ${before[index] ?? "(none)"}`);
    changed.push(`line ${index + 1}: walked  ${after[index] ?? "(none)"}`);
  }
  return changed;
}

if (import.meta.main) {
  const rows = await walk();
  const text = page(rows);
  console.log(text);
  let ok = rows.every((row) => row.holds);
  if (process.argv.includes("--write")) {
    writeFileSync(WALK_DOC, text);
  } else {
    const saved = existsSync(WALK_DOC) ? readFileSync(WALK_DOC, "utf8") : "";
    const changed = differentLines(saved, text);
    if (changed.length > 0) {
      console.log(changed.join("\n"));
      console.log("docs/checkpoint-walk.md differs from this walk: run bun run walk --write");
      ok = false;
    }
  }
  process.exit(ok ? 0 : 1);
}
