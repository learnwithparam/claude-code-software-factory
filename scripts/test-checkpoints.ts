// bun run walk: proves every checkpoint tag is honest.
// For each tag checkpoint/NN-slug, main's rules for NN must FAIL on the tag before it
// and PASS on the tag itself. Trees come from `git archive`, so nothing in your work folder moves.
// --write saves the table to docs/checkpoint-walk.md. Exit 0 only when every tag holds.
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "./structure";
import { checkNumbers, verify } from "./verify";

function git(args: string[]): string {
  const result = Bun.spawnSync(["git", ...args], { cwd: ROOT, stdout: "pipe", stderr: "pipe" });
  return result.stdout.toString().trim();
}

const tags = git(["tag", "--list", "checkpoint/*"]).split("\n").filter(Boolean).sort();

function treeAt(tag: string, scratch: string): string {
  const dir = join(scratch, tag.replace("/", "-"));
  mkdirSync(dir, { recursive: true });
  const archive = Bun.spawnSync(["sh", "-c", `git archive ${tag} | tar -x -C '${dir}'`], {
    cwd: ROOT,
  });
  if (archive.exitCode !== 0) throw new Error(`could not unpack ${tag}`);
  // Rules that run code in the tree reuse this repo's installed packages.
  symlinkSync(join(ROOT, "node_modules"), join(dir, "node_modules"));
  return dir;
}

type Row = { tag: string; failsBefore: boolean; passesAt: boolean };

async function walk(): Promise<Row[]> {
  const scratch = mkdtempSync(join(tmpdir(), "checkpoint-walk-"));
  const numbers = new Set(checkNumbers());
  const rows: Row[] = [];
  try {
    for (const [index, tag] of tags.entries()) {
      const number = tag.split("/")[1]?.slice(0, 2) ?? "";
      if (!numbers.has(number)) throw new Error(`${tag} has no checks/${number}-*.ts on main`);
      const own = await verify(number, treeAt(tag, scratch), false);
      const previous = tags[index - 1];
      // The first tag has nothing before it: its rules must hold, and that is all.
      const before = previous ? await verify(number, treeAt(previous, scratch), false) : null;
      rows.push({ tag, failsBefore: before ? !before.pass : true, passesAt: own.pass });
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
  return rows;
}

const rows = await walk();
const good = rows.filter((row) => row.failsBefore && row.passesAt).length;
const mark = (ok: boolean) => (ok ? "yes" : "NO");
const table = [
  "| Tag | Fails on the tag before | Passes on its own tag |",
  "|---|---|---|",
  ...rows.map((row) => `| ${row.tag} | ${mark(row.failsBefore)} | ${mark(row.passesAt)} |`),
].join("\n");
const summary = `${good}/${rows.length} tags: fails-before, passes-at`;
console.log(`${table}\n\n${summary}`);

if (process.argv.includes("--write")) {
  const intro = [
    "Written by `bun run walk`.",
    "Each tag's check must fail on the tag before it and pass on its own tag.",
  ].join(" ");
  const page = [`# Checkpoint walk`, intro, table, summary].join("\n\n");
  writeFileSync(join(ROOT, "docs", "checkpoint-walk.md"), `${page}\n`);
}
process.exit(good === rows.length ? 0 : 1);
