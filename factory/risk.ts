// Risk: how careful a human must be with a change.
//
// classify() is a port of the factory's Go risk package (internal/risk/risk.go): protected paths
// and very large diffs are high, code with no test change is at least medium, a small change of
// docs or tests is low. rateChange() adds the repo's own tiers from .ai-sdlc/governance.json on
// top. The agent may raise the result (raise()), never lower it.
import type { Governance, Tier } from "./schema";

export type RiskClass = "low" | "medium" | "high";
export type ChangedFile = { path: string; added: number; removed: number };
export type Change = { files: ChangedFile[]; protectedPaths?: string[] };
export type Score = { riskClass: RiskClass; points: number; reasons: string[] };

// Size thresholds, in changed lines.
const SMALL_DIFF = 50;
const MEDIUM_DIFF = 300;

type FileKind = "code" | "doc" | "test";

function kindOf(path: string): FileKind {
  const base = path.split("/").pop() ?? path;
  const testName = /_test\.go$/.test(base) || base.includes(".test.") || base.includes(".spec.");
  const testFolder = /^tests?\//.test(path) || path.includes("/testdata/");
  if (testName || testFolder) return "test";
  const docName = base.endsWith(".md") || base.endsWith(".txt");
  if (path.startsWith("docs/") || docName || base === "LICENSE" || base === "CHANGELOG") {
    return "doc";
  }
  return "code";
}

// True when path sits under an entry: a path prefix, or a glob.
export function isProtected(path: string, protectedPaths: string[]): boolean {
  return protectedPaths.some((entry) => {
    const trimmed = entry.replace(/\/$/, "");
    if (path === trimmed || path.startsWith(`${trimmed}/`)) return true;
    return new Bun.Glob(trimmed).match(path);
  });
}

function sizePoints(files: ChangedFile[], score: Score): void {
  const lines = files.reduce((total, file) => total + file.added + file.removed, 0);
  if (files.length === 0) {
    score.points += 100;
    score.reasons.push("no changed files known");
  } else if (lines > MEDIUM_DIFF) {
    score.points += 100;
    score.reasons.push(`large diff, ${lines} lines`);
  } else if (lines > SMALL_DIFF) {
    score.points += 30;
    score.reasons.push(`medium diff, ${lines} lines`);
  }
}

function classOf(points: number): RiskClass {
  if (points >= 100) return "high";
  if (points >= 30) return "medium";
  return "low";
}

export function classify(change: Change): Score {
  const score: Score = { riskClass: "low", points: 0, reasons: [] };
  const kinds = change.files.map((file) => kindOf(file.path));
  for (const file of change.files) {
    if (isProtected(file.path, change.protectedPaths ?? [])) {
      score.points += 100;
      score.reasons.push(`touches protected path ${file.path}`);
    }
  }
  sizePoints(change.files, score);
  if (kinds.includes("code")) {
    score.points += 20;
    if (!kinds.includes("test")) {
      score.points += 30;
      score.reasons.push("code changed with no test change");
    }
  }
  score.riskClass = classOf(score.points);
  if (score.reasons.length === 0) score.reasons = ["small change"];
  return score;
}

// The Go package asks policy whether a class may merge with no human. Here the policy is the list
// of classes allowed to. The factory itself never merges; this answers what a policy would allow.
export type Decision = { allow: boolean; reason: "policy_allowed" | "policy_not_allowlisted" };
export function autoMergeAllowed(allowed: RiskClass[], riskClass: RiskClass): Decision {
  if (allowed.includes(riskClass)) return { allow: true, reason: "policy_allowed" };
  return { allow: false, reason: "policy_not_allowlisted" };
}

const ORDER: Tier[] = ["low", "medium", "high", "protected"];
export const tierRank = (tier: Tier) => ORDER.indexOf(tier);
export const higher = (first: Tier, second: Tier) =>
  tierRank(first) >= tierRank(second) ? first : second;

// The tier of one file under governance: protected first, then the highest tier whose paths
// match, then the default.
export function rateFile(path: string, governance: Governance): Tier {
  if (isProtected(path, governance.protectedPaths)) return "protected";
  let tier: Tier | null = null;
  for (const rule of governance.tiers) {
    if (!isProtected(path, rule.paths)) continue;
    tier = tier ? higher(tier, rule.tier) : rule.tier;
  }
  return tier ?? governance.defaultTier;
}

export type FileRating = { path: string; tier: Tier };
export type ChangeRating = { tier: Tier; files: FileRating[]; reasons: string[] };

export function rateChange(files: ChangedFile[], governance: Governance): ChangeRating {
  const rated = files.map((file) => ({ path: file.path, tier: rateFile(file.path, governance) }));
  const score = classify({ files, protectedPaths: governance.protectedPaths });
  let tier: Tier = score.riskClass;
  for (const file of rated) tier = higher(tier, file.tier);
  const reasons = [...score.reasons];
  for (const file of rated) {
    if (tierRank(file.tier) > tierRank("low")) reasons.push(`${file.path} is ${file.tier}`);
  }
  return { tier, files: rated, reasons };
}

// Files a reviewer should read first: rated medium or higher.
export function hotspots(paths: string[], governance: Governance): FileRating[] {
  const rated = paths.map((path) => ({ path, tier: rateFile(path, governance) }));
  return rated.filter((file) => tierRank(file.tier) >= tierRank("medium"));
}

// The agent may say a change is riskier than the code thinks. It may never say it is safer.
export function raise(computed: Tier, claimed: Tier | undefined): Tier {
  if (!claimed) return computed;
  return higher(computed, claimed);
}
