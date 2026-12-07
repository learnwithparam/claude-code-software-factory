// The screencast check passes a good tree and names the problem on each bad page and cast.
import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { castProblems, readCast, screencastProblems } from "../../scripts/screencasts";
import { ROOT } from "../../scripts/structure";

const folder = join(ROOT, "fixtures", "screencasts");
const header = JSON.stringify({ version: 2, width: 70, height: 22 });
const castOf = (text: string) => `${header}\n${JSON.stringify([0.1, "o", text])}\n`;

describe("screencasts", () => {
  test("a tree where every page embeds a GIF with a good cast has no problems", () => {
    expect(screencastProblems(join(folder, "good"))).toEqual([]);
  });

  test("each bad page and cast is named once, with its reason", () => {
    expect(screencastProblems(join(folder, "bad"))).toEqual([
      "01-blueprint.md shows no screencast: embed ![...](../recordings/<name>.gif)",
      "plain.cast shows no Claude Code screen; lesson 02 must show Claude at work",
      "wide.cast is 120 columns wide; keep it at 100 or less",
      "broken.cast is not a valid asciinema cast: version is 1, not 2 or 3",
      "05-boundaries.md shows missing.gif, which is missing",
      "orphan.gif has no orphan.cast beside it",
    ]);
  });

  test("a v3 cast's times add up from the event before", () => {
    const text = `${JSON.stringify({ version: 3, term: { cols: 70, rows: 22 } })}
[0.5,"o","a"]
[0.25,"o","b"]
`;
    expect(readCast(text).events.map((event) => event.time)).toEqual([0.5, 0.75]);
  });

  test("a v2 cast that goes back in time is broken", () => {
    const text = `${header}\n[1,"o","a"]\n[0.5,"o","b"]\n`;
    expect(castProblems("late.cast", text, "00")).toEqual([
      "late.cast is not a valid asciinema cast: line 3 goes back in time",
    ]);
  });

  test("a cast that shows a key fails", () => {
    const key = `${"sk-"}ant-${"a".repeat(24)}`;
    expect(castProblems("leak.cast", castOf(`export KEY=${key}`), "00")).toEqual([
      "leak.cast shows an Anthropic key; record it again without it",
    ]);
  });

  test("Claude's screen counts when a character set code splits its name from its version", () => {
    const screen = `Claude Code${String.fromCharCode(27)}(B v2.1.337`;
    expect(castProblems("claude.cast", castOf(screen), "05")).toEqual([]);
  });

  test("a command cast is fine for a lesson that need not show Claude", () => {
    expect(castProblems("doctor.cast", castOf("doctor: ready"), "08")).toEqual([]);
  });
});
