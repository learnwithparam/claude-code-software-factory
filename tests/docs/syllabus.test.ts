// syllabus.json is made from backlog/ and docs/learner/: every ticket lands once, in its lesson.
import { describe, expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../../scripts/structure";
import { buildTree, problems, readTicket } from "../../scripts/syllabus";

const tree = buildTree();
const keysIn = (title: string) => {
  const module = tree.modules.find((entry) => entry.title === title);
  return (module?.units ?? []).flatMap((unit) => unit.items.map((item) => item.key));
};

describe("syllabus", () => {
  test("every backlog ticket lands in exactly one place", () => {
    const tickets = readdirSync(join(ROOT, "backlog")).filter((name) => name.startsWith("ILI-"));
    const keys = tree.modules.flatMap((module) => {
      return module.units.flatMap((unit) => unit.items.map((item) => String(item.key)));
    });
    for (const name of tickets) {
      const key = name.replace(".md", "").toLowerCase();
      expect(keys.filter((found) => found === key)).toEqual([key]);
    }
  });

  test("homework tickets get the Homework module", () => {
    expect(keysIn("Homework")).toEqual([
      "ili-121",
      "ili-122",
      "ili-123",
      "ili-124",
      "ili-126",
      "ili-127",
      "ili-128",
      "ili-129",
    ]);
  });

  test("the fallback ticket sits under the capstone, with its note", () => {
    expect(keysIn("Capstone Sprint from Issue to PR")).toContain("ili-125");
  });

  test("a ticket whose lesson is no module fails with the lesson named", () => {
    const text = "---\nid: ILI-999\ntitle: Odd\nlesson: Lesson Nine\n---\n";
    expect(() => readTicket("ILI-999.md", text)).toThrow('lesson "Lesson Nine" is not a module');
  });

  test("duplicate keys and dashes are named", () => {
    const item = { key: "ili-1", kind: "task", title: "Fix it \u2014 now" };
    const unit = { key: "u", title: "Unit", items: [item, item] };
    const source = { repo: "learnwithparam/claude-code-software-factory", ref: "main", sha: "" };
    const document = { source, tree: { modules: [{ key: "m", title: "M", units: [unit] }] } };
    expect(problems(document)).toEqual(["item ili-1: duplicate key ili-1", "no em or en dashes"]);
  });
});
