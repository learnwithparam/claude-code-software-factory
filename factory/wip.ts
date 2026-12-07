// The WIP limit: no new run while maxOpenFactoryPRs factory PRs are open.
// Online, gh counts the open PRs labelled factory. Offline, the local run folders count:
// a run at draft_pr or stale has a PR that is not merged yet.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseRunState } from "./schema";

export type WipCheck = {
  limit: number;
  offline: boolean;
  runsDir: string;
  // The gh command to ask. A test passes a fake one.
  gh?: string;
};

const OPEN_STATES = ["draft_pr", "stale"];

export function openLocalRuns(runsDir: string): string[] {
  if (!existsSync(runsDir)) return [];
  return readdirSync(runsDir).filter((id) => {
    const path = join(runsDir, id, "state.json");
    if (!existsSync(path)) return false;
    const parsed = parseRunState(JSON.parse(readFileSync(path, "utf8")));
    return parsed.ok && OPEN_STATES.includes(parsed.value.state);
  });
}

function openOnGitHub(command: string): number | null {
  const listed = Bun.spawnSync(
    [command, "pr", "list", "--label", "factory", "--state", "open", "--json", "number"],
    { stdout: "pipe", stderr: "pipe" },
  );
  if (listed.exitCode !== 0) return null;
  return (JSON.parse(listed.stdout.toString()) as unknown[]).length;
}

export function wipRefusal(check: WipCheck): string | null {
  if (check.offline) {
    const open = openLocalRuns(check.runsDir).length;
    if (open < check.limit) return null;
    const waiting = `${open} factory runs wait at a draft PR here`;
    return `${waiting} and the limit is ${check.limit}: finish one first`;
  }
  const open = openOnGitHub(check.gh ?? "gh");
  if (open === null) {
    return "could not count open factory PRs with gh (run gh auth login, or add --offline)";
  }
  if (open < check.limit) return null;
  return `${open} factory PRs are open and the limit is ${check.limit}: finish one first`;
}
