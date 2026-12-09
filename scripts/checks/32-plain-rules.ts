// Learner and leader docs follow the plain-writing rules: no should, would, may, could,
// contractions or semicolons. scripts/plain-rules.mjs is teach's file, copied as is.
const listed = Bun.spawnSync(
  ["git", "ls-files", "--", "docs/*.md", "README.md", ".ai-sdlc/GLOSSARY.md"],
  {
    stdout: "pipe",
  },
);
const files = listed.stdout.toString().split("\n").filter(Boolean);
const run = Bun.spawnSync(["node", "scripts/plain-rules.mjs", ...files], {
  stdout: "inherit",
  stderr: "inherit",
});
process.exit(run.exitCode ?? 1);

export {};
