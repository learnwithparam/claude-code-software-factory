// The few git and shell calls the factory makes, each with its output kept.
export type Ran = { code: number; output: string };

export function runCommand(command: string[], cwd: string, env: Record<string, string> = {}): Ran {
  try {
    const finished = Bun.spawnSync(command, {
      cwd,
      stdout: "pipe",
      stderr: "pipe",
      stdin: "ignore",
      env: { ...process.env, ...env },
    });
    const output = `${finished.stdout.toString()}${finished.stderr.toString()}`;
    return { code: finished.exitCode ?? 1, output };
  } catch (error) {
    return { code: 127, output: String(error) };
  }
}

// Commits the factory makes have one author and are never signed.
const IDENTITY = [
  "-c",
  "user.name=iLinear factory",
  "-c",
  "user.email=factory@ilinear.invalid",
  "-c",
  "commit.gpgsign=false",
];

export const git = (cwd: string, ...gitArgs: string[]) =>
  runCommand(["git", ...IDENTITY, ...gitArgs], cwd);

export function gitText(cwd: string, ...gitArgs: string[]): string {
  const ran = git(cwd, ...gitArgs);
  if (ran.code !== 0) return "";
  return ran.output.trim();
}

export const headSha = (cwd: string) => gitText(cwd, "rev-parse", "HEAD");
export const isGitRepo = (cwd: string) => git(cwd, "rev-parse", "--git-dir").code === 0;

export function changedFiles(cwd: string, base: string, head = "HEAD"): string[] {
  const text = gitText(cwd, "diff", "--name-only", base, head);
  return text.split("\n").filter(Boolean).sort();
}

export type LineCount = { path: string; added: number; removed: number };

export function lineCounts(cwd: string, base: string, head = "HEAD"): LineCount[] {
  const text = gitText(cwd, "diff", "--numstat", base, head);
  return text
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [added, removed, path] = line.split("\t");
      return { path, added: Number(added) || 0, removed: Number(removed) || 0 };
    });
}

// True when every commit on base is already in HEAD.
export const upToDate = (cwd: string, base: string) =>
  git(cwd, "merge-base", "--is-ancestor", base, "HEAD").code === 0;
