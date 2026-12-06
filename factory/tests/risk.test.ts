// Every case from the Go risk package's tests, then the governance tiers on top.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { autoMergeAllowed, classify, raise, rateChange, rateFile } from "../risk";
import { type Governance, parseGovernance } from "../schema";

const file = (path: string, added: number, removed = 0) => ({ path, added, removed });

const goCases = [
  { name: "docs only", files: [file("docs/a.md", 10, 2), file("README.md", 1, 1)], want: "low" },
  {
    name: "small code with tests",
    files: [file("a/a.go", 10, 2), file("a/a_test.go", 20)],
    want: "low",
  },
  { name: "code without tests", files: [file("a/a.go", 10, 2)], want: "medium" },
  { name: "medium diff docs", files: [file("docs/a.md", 100)], want: "medium" },
  { name: "large diff docs", files: [file("docs/a.md", 400)], want: "high" },
  {
    name: "protected prefix",
    files: [file(".github/workflows/x.yml", 1)],
    protectedPaths: [".github/workflows", "internal/core/*.go"],
    want: "high",
  },
  {
    name: "protected glob",
    files: [file("internal/core/x.go", 1), file("internal/core/x_test.go", 1)],
    protectedPaths: [".github/workflows", "internal/core/*.go"],
    want: "high",
  },
  { name: "unknown files", files: [], want: "high" },
];

describe("classify (port of risk_test.go)", () => {
  for (const goCase of goCases) {
    test(goCase.name, () => {
      const score = classify({ files: goCase.files, protectedPaths: goCase.protectedPaths });
      expect(score.riskClass).toBe(goCase.want as "low");
    });
  }

  test("auto merge follows the allow list", () => {
    expect(autoMergeAllowed(["low"], "low")).toEqual({ allow: true, reason: "policy_allowed" });
    expect(autoMergeAllowed(["low"], "medium")).toEqual({
      allow: false,
      reason: "policy_not_allowlisted",
    });
    expect(autoMergeAllowed([], "low")).toEqual({
      allow: false,
      reason: "policy_not_allowlisted",
    });
  });
});

function templateGovernance(): Governance {
  const path = join(import.meta.dir, "..", "templates", "governance.json");
  const parsed = parseGovernance(JSON.parse(readFileSync(path, "utf8")));
  if (!parsed.ok) throw new Error(parsed.why);
  return parsed.value;
}

describe("governance tiers", () => {
  const governance = templateGovernance();

  test("a migration is high under the template", () => {
    const rating = rateChange([file("services/api/migrations/004.sql", 0)], governance);
    expect(rating.tier).toBe("high");
  });

  test("each file gets its own tier", () => {
    expect(rateFile("apps/web/src/main.tsx", governance)).toBe("medium");
    expect(rateFile("docs/guide.md", governance)).toBe("low");
    expect(rateFile("verify/feature.sh", governance)).toBe("protected");
  });

  test("the agent may raise the tier but never lower it", () => {
    expect(raise("low", "high")).toBe("high");
    expect(raise("high", "low")).toBe("high");
    expect(raise("medium", undefined)).toBe("medium");
  });
});
