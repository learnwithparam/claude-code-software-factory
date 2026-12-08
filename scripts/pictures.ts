// bun run check 32-pictures: the README and every lesson page show real pictures of the app.
// It reads only the committed markdown and PNG files. It never starts a browser.
// `bun run shots` makes the pictures. This file only checks that they are used and exist.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { ROOT } from "./structure";

const LESSON_PAGE = /^0[1-8]-.*\.md$/;
// ![words](path), ![words](<path with spaces>) and either one with a "title".
const MARKDOWN_IMAGE = /!\[[^\]]*\]\(\s*(?:<([^>]+)>|([^)\s]+))(?:\s+"[^"]*")?\s*\)/g;
const HTML_IMAGE = /<img\b[^>]*\bsrc=["']([^"']+)["']/g;
const FENCE = /^\s*(`{3,}|~{3,})/;

// The lines of a page outside code fences, so an example image in a fence does not count.
function proseOf(markdown: string): string {
  let fence = "";
  const kept: string[] = [];
  for (const line of markdown.split("\n")) {
    const marker = line.match(FENCE)?.[1] ?? "";
    if (fence === "" && marker !== "") fence = marker;
    else if (fence !== "" && marker.startsWith(fence)) fence = "";
    else if (fence === "") kept.push(line);
  }
  return kept.join("\n");
}

// Every image a page links to, as written in the page.
export function imageLinks(markdown: string): string[] {
  const prose = proseOf(markdown);
  const links = [...prose.matchAll(MARKDOWN_IMAGE), ...prose.matchAll(HTML_IMAGE)];
  return links.map((match) => match[1] ?? match[2]);
}

function isWebAddress(link: string): boolean {
  return /^[a-z]+:\/\//i.test(link) || link.startsWith("data:");
}

function markdownFiles(folder: string, found: string[] = []): string[] {
  if (!existsSync(folder)) return found;
  for (const entry of readdirSync(folder)) {
    const path = join(folder, entry);
    if (statSync(path).isDirectory()) markdownFiles(path, found);
    else if (entry.endsWith(".md")) found.push(path);
  }
  return found;
}

function imageFiles(folder: string): string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((entry) => /\.(png|jpe?g|gif|svg|webp)$/i.test(entry))
    .map((entry) => join(folder, entry));
}

function readmeProblems(root: string): string[] {
  const readme = join(root, "README.md");
  const text = existsSync(readme) ? readFileSync(readme, "utf8") : "";
  const problems: string[] = [];
  if (imageLinks(text).length === 0) problems.push("README.md has no image");
  if (!/^```mermaid\s*$/m.test(text)) problems.push("README.md has no ```mermaid block");
  return problems;
}

function lessonProblems(root: string): string[] {
  const lessons = join(root, "docs", "learner");
  const pages = existsSync(lessons) ? readdirSync(lessons) : [];
  return pages
    .filter((name) => LESSON_PAGE.test(name))
    .sort()
    .filter((page) => imageLinks(readFileSync(join(lessons, page), "utf8")).length === 0)
    .map((page) => `docs/learner/${page} has no image`);
}

// Broken links, then images in docs/images that no page links to.
function linkProblems(root: string): string[] {
  const problems: string[] = [];
  const used = new Set<string>();
  const pages = [join(root, "README.md"), ...markdownFiles(join(root, "docs"))];
  for (const page of pages.filter((path) => existsSync(path))) {
    const links = imageLinks(readFileSync(page, "utf8")).filter((link) => !isWebAddress(link));
    for (const link of links) {
      const target = resolve(dirname(page), decodeURI(link.split("#")[0]));
      used.add(target);
      if (!existsSync(target)) {
        problems.push(`${relative(root, page)} links to ${link}, which does not exist`);
      }
    }
  }
  const unused = imageFiles(join(root, "docs", "images")).filter((image) => !used.has(image));
  for (const image of unused) {
    problems.push(`${relative(root, image)} is not used by any page: link it or delete it`);
  }
  return problems;
}

const CAPTION = /^> \*\*Shows:\*\* \S/;

// A picture on its own line needs a caption right under it, so a reader knows what to look at.
// The caption is the next line that is not blank: "> **Shows:** what the picture shows."
function captionProblems(root: string): string[] {
  const problems: string[] = [];
  const pages = [join(root, "README.md"), ...markdownFiles(join(root, "docs"))];
  for (const page of pages.filter((path) => existsSync(path))) {
    const lines = proseOf(readFileSync(page, "utf8")).split("\n");
    lines.forEach((line, index) => {
      if (!/^\s*!\[/.test(line)) return;
      const next = lines.slice(index + 1).find((later) => later.trim() !== "") ?? "";
      if (!CAPTION.test(next)) {
        const picture = line.trim().slice(0, 50);
        const where = relative(root, page);
        problems.push(`${where}: the picture "${picture}" needs a "> **Shows:**" caption under it`);
      }
    });
  }
  return problems;
}

// Every problem with the pictures under one repo root, in plain words.
export function pictureProblems(root: string): string[] {
  return [
    ...readmeProblems(root),
    ...lessonProblems(root),
    ...linkProblems(root),
    ...captionProblems(root),
  ];
}

if (import.meta.main) {
  const problems = pictureProblems(ROOT);
  for (const problem of problems) console.log(`pictures: ${problem}`);
  if (problems.length > 0) process.exit(1);
  console.log("pictures: the README and every lesson page show pictures.");
  console.log("pictures: every link works and every picture has a caption.");
}
