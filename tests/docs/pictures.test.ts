// The pictures check: each small repo under fixtures/pictures breaks one rule, and only that one.
import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { imageLinks, pictureProblems } from "../../scripts/pictures";
import { ROOT } from "../../scripts/structure";

const fixture = (name: string) => join(ROOT, "tests", "docs", "fixtures", "pictures", name);

describe("pictures check", () => {
  test("a README with a picture and a diagram, and a lesson with a picture, pass", () => {
    expect(pictureProblems(fixture("good"))).toEqual([]);
  });

  test("a README with no image fails", () => {
    expect(pictureProblems(fixture("readme-without-image"))).toEqual(["README.md has no image"]);
  });

  test("a README with no mermaid block fails", () => {
    expect(pictureProblems(fixture("readme-without-mermaid"))).toEqual([
      "README.md has no ```mermaid block",
    ]);
  });

  test("a lesson page with no image fails, and an image inside a code fence does not count", () => {
    expect(pictureProblems(fixture("lesson-without-image"))).toEqual([
      "docs/learner/01-one.md has no image",
    ]);
  });

  test("a link to an image that does not exist fails", () => {
    expect(pictureProblems(fixture("broken-link"))).toEqual([
      "docs/learner/01-one.md links to ../images/missing.png, which does not exist",
    ]);
  });

  test("an image in docs/images that no page uses fails", () => {
    expect(pictureProblems(fixture("orphan"))).toEqual([
      "docs/images/unused.png is not used by any page: link it or delete it",
    ]);
  });

  test("a picture with no caption under it fails", () => {
    expect(pictureProblems(fixture("no-caption"))).toEqual([
      'docs/learner/01-one.md: the picture "![The board](../images/board.png)" ' +
        'needs a "> **Shows:**" caption under it',
    ]);
  });

  test("markdown and html images are both found", () => {
    const page = '![a](one.png)\n<img src="two.png" alt="b">\n![c](<three four.png> "title")';
    expect(imageLinks(page)).toEqual(["one.png", "three four.png", "two.png"]);
  });
});
