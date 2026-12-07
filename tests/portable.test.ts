// Learners run this repo on any machine: a laptop, a Linux VPS, a cloud box or a container with no
// screen. Code we ship must not lean on one person's Mac. Recordings and holdouts are data, so the
// scan reads only the code and config a learner runs.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../scripts/structure";

// Each pattern names a thing that works on a Mac and breaks elsewhere.
const MAC_ONLY: { pattern: RegExp; why: string }[] = [
  { pattern: /\/opt\/homebrew/, why: "a Homebrew path exists only on a Mac" },
  { pattern: /\/Users\/[a-z]/, why: "a home folder path names one person's Mac" },
  { pattern: /\/private\/tmp\b|\/var\/folders\//, why: "a Mac temp folder; use tmpdir()" },
  { pattern: /sed -i ''/, why: "sed -i '' is the BSD form; GNU sed reads '' as a file" },
  { pattern: /\bpbcopy\b|\bpbpaste\b/, why: "the clipboard tools exist only on a Mac" },
  { pattern: /\bdate -j\b|\bstat -f\b/, why: "these flags exist only in BSD date and stat" },
  { pattern: /\[\s*["']open["']|^\s*open\s+(-a\b|https?:|\.|\/)/, why: "open starts a Mac app" },
  { pattern: /\[\s*["']rsync["']/, why: "rsync is missing on many cloud and container images" },
];

const CODE = /\.(ts|tsx|js|mjs|sh|json|toml|yml|yaml)$/;
const DATA = /^(finished|holdout|docs|backlog|node_modules)\/|(^|\/)bun\.lock$/;

// Files that name a Mac path on purpose, to prove the code refuses or handles it.
const NAMES_MAC_ON_PURPOSE = new Set([
  "tests/portable.test.ts",
  "factory/tests/recordings.test.ts",
]);

export function macOnlyLines(path: string, text: string): string[] {
  const found: string[] = [];
  for (const [index, line] of text.split("\n").entries()) {
    for (const rule of MAC_ONLY) {
      if (rule.pattern.test(line)) found.push(`${path}:${index + 1}: ${rule.why}`);
    }
  }
  return found;
}

function shippedCode(): string[] {
  const result = Bun.spawnSync(["git", "ls-files"], { cwd: ROOT });
  const files = result.stdout.toString().split("\n").filter(Boolean);
  return files.filter(
    (file) => CODE.test(file) && !DATA.test(file) && !NAMES_MAC_ON_PURPOSE.has(file),
  );
}

describe("the repo runs on any machine", () => {
  test("a Mac-only line is found", () => {
    const sample = [
      "const bin = '/opt/homebrew/bin/agg';",
      "sed -i '' 's/a/b/' x",
      "fine()",
      'spawn(["open", url])',
      'const folder = "/private/tmp/run";',
      'const cache = "/var/folders/57/T/x";',
    ];
    expect(macOnlyLines("x.sh", sample.join("\n"))).toHaveLength(5);
  });

  test("no shipped code file leans on a Mac", () => {
    const found = shippedCode().flatMap((file) =>
      macOnlyLines(file, readFileSync(join(ROOT, file), "utf8")),
    );
    expect(found).toEqual([]);
  });

  test("the setup page installs the browser with its Linux system libraries", () => {
    const setup = readFileSync(join(ROOT, "docs/learner/00-setup.md"), "utf8");
    expect(setup).toContain("bunx playwright install --with-deps chromium");
  });

  test("CI runs the whole check on Linux", () => {
    const workflow = readFileSync(join(ROOT, ".github/workflows/check.yml"), "utf8");
    expect(workflow).toMatch(/runs-on: ubuntu-latest/);
    expect(workflow).toMatch(/run: bun run check$/m);
  });
});
