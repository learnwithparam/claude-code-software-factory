// Checkpoint 00, pre-work: the app runs and still has the three defects the course fixes live.
// A planted defect counts only when its hidden test fails, so a tree with a defect already
// fixed (or a test that no longer runs) does not pass as the start.
import { join } from "node:path";
import { ROOT } from "../scripts/structure";
import { has, type Rule, run } from "./lib/rule";

// The grader's own holdout runner, pointed at the tree under test.
function holdoutFails(dir: string, id: string): boolean {
  const result = run(ROOT, ["bun", join(ROOT, "scripts", "holdout.ts"), id, "--root", dir]);
  return result.output.includes(`HOLDOUT ${id} status=FAIL`);
}

const rules: Rule[] = [
  {
    says: "the api answers its health check",
    test: async (dir) => {
      const { createApp } = await import(join(dir, "services/api/src/app.ts"));
      const { openDb, seed } = await import(join(dir, "services/api/src/db.ts"));
      const db = openDb();
      seed(db);
      const response = await createApp(db, { log: () => {} }).request("/api/health");
      return response.status === 200;
    },
    tryNext: "Run bun install, then bun run api, and read the first error",
  },
  {
    says: "every backlog ticket has a hidden test",
    test: (dir) => {
      const tickets = run(dir, ["ls", "backlog"]).output.split("\n").filter(Boolean);
      const ids = tickets.map((name) => name.replace(/\.md$/, ""));
      return ids.length > 0 && ids.every((id) => has(dir, `holdout/${id}`));
    },
    tryNext: "Check out checkpoint/00-start again with git checkout",
  },
  {
    says: "planted: ILI-101 leak (the signing secret still reaches the web page)",
    test: (dir) => holdoutFails(dir, "ILI-101"),
    tryNext: "Start from checkpoint/00-start: this defect is fixed live in the boundaries lesson",
  },
  {
    says: "planted: ILI-102 race (two workers still send one webhook twice)",
    test: (dir) => holdoutFails(dir, "ILI-102"),
    tryNext: "Start from checkpoint/00-start: this defect is fixed live in the gates lesson",
  },
  {
    says: "planted: ILI-112 stale write (an old save still beats a newer one)",
    test: (dir) => holdoutFails(dir, "ILI-112"),
    tryNext: "Start from checkpoint/00-start: this defect is fixed live in the skills lesson",
  },
];

export default rules;
