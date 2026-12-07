// The README opens with the four promise headings, shows the app and the factory,
// and lists one lesson row per checkpoint tag with its verify command.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { imageLinks } from "../../scripts/pictures";
import { ROOT } from "../../scripts/structure";

const readme = readFileSync(join(ROOT, "README.md"), "utf8");

// The checkpoint tags, named the same as the rule files in checks/: checks/03-specs.ts is
// checkpoint/03-specs. The file names work with no git, so this runs in any container.
const checkpointTags = readdirSync(join(ROOT, "checks"))
  .filter((file) => /^\d\d-.+\.ts$/.test(file))
  .map((file) => `checkpoint/${file.replace(/\.ts$/, "")}`)
  .sort();

function headings(): string[] {
  return readme.split("\n").filter((line) => /^## /.test(line));
}

function lessonRows(): string[][] {
  const section = readme.split(/^## /m).find((part) => part.startsWith("Lessons"));
  const rows = (section ?? "").split("\n").filter((line) => line.startsWith("|"));
  const cells = rows.map((row) =>
    row
      .split("|")
      .slice(1, -1)
      .map((cell) => cell.trim()),
  );
  return cells.slice(2);
}

describe("README", () => {
  test("opens with the four promise headings, then Lessons and Start here", () => {
    const found = headings();
    expect(found.slice(0, 4)).toEqual([
      "## Objective",
      "## Outcome",
      "## Transformation",
      "## Goal",
    ]);
    const lessons = found.indexOf("## Lessons");
    const start = found.indexOf("## Start here");
    expect(lessons).toBeGreaterThan(3);
    expect(start).toBeGreaterThan(lessons);
  });

  test("shows a picture of the app and a mermaid diagram of the factory", () => {
    expect(imageLinks(readme).length).toBeGreaterThan(0);
    expect(readme).toMatch(/^```mermaid\s*$/m);
  });

  test("the lessons table has one row per checkpoint tag, in order", () => {
    expect(checkpointTags).toHaveLength(9);
    const tags = lessonRows().map((row) => row[1]);
    expect(tags).toEqual(checkpointTags.map((tag) => `\`${tag}\``));
  });

  test("each lesson row names its own verify command", () => {
    const commands = lessonRows().map((row) => row[3]);
    const expected = checkpointTags.map((tag) => `\`bun run verify ${tag.slice(11, 13)}\``);
    expect(commands).toEqual(expected);
  });

  test("the checkpoint tags in git, when git has them, are the ones the table lists", () => {
    // A container may have no git at all, and a copy of the repo may have no tags.
    if (!Bun.which("git")) return;
    const listed = Bun.spawnSync(["git", "tag", "-l", "checkpoint/*"], { cwd: ROOT });
    const tags = listed.exitCode === 0 ? listed.stdout.toString().trim().split("\n") : [];
    const known = tags.filter((tag) => tag !== "");
    if (known.length > 0) expect(known.sort()).toEqual(checkpointTags);
  });
});
