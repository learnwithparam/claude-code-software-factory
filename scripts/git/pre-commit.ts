// Git pre-commit hook: refuses a commit whose staged lines hold a secret shape.
// It reads only the lines being added, so an old file never blocks a new commit.
// bun run hooks:install points git at scripts/git, where the pre-commit file runs this.
import { findSecret } from "../secret-shapes";

export function stagedProblems(diff: string): string[] {
  const problems: string[] = [];
  let file = "";
  for (const line of diff.split("\n")) {
    if (line.startsWith("+++ b/")) file = line.slice(6);
    if (!line.startsWith("+") || line.startsWith("+++")) continue;
    const secret = findSecret(line);
    if (secret) problems.push(`${file}: a staged line holds ${secret}`);
  }
  return problems;
}

if (import.meta.main) {
  const diff = Bun.spawnSync(["git", "diff", "--cached", "--unified=0"]).stdout.toString();
  const problems = stagedProblems(diff);
  for (const problem of problems) console.error(`pre-commit: ${problem}`);
  if (problems.length > 0) {
    console.error("pre-commit: take the secret out, keep it in an env file, and stage again.");
    process.exit(1);
  }
}
