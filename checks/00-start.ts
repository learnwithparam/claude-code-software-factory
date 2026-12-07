// Checkpoint 00, pre-work: the app runs and still has the three defects the course fixes live.
// A planted defect counts only when its hidden test fails, so a tree with a defect already
// fixed (or a test that no longer runs) does not pass as the start.
import { join } from "node:path";
import { unfairFailure } from "../scripts/holdout";
import { ROOT } from "../scripts/structure";
import { has, type Rule, read, run } from "./lib/rule";

// The holdout: field of a ticket. Child tickets of an epic share their parent's holdout folder.
function holdoutFolder(ticket: string): string {
  return ticket.match(/^holdout: (\S+)$/m)?.[1] ?? "";
}

// The grader's own holdout runner, pointed at the tree under test. A planted defect counts only
// when its hidden test fails fairly (an AC- test, no crash) with the defect's own message.
function holdoutFails(dir: string, id: string, message: string): boolean {
  const command = ["bun", join(ROOT, "scripts", "holdout.ts"), id, "--verbose", "--root", dir];
  const { output } = run(ROOT, command);
  if (!output.includes(`HOLDOUT ${id} status=FAIL`)) return false;
  return unfairFailure(output) === null && output.includes(`error: ${message}`);
}

const rules: Rule[] = [
  {
    says: "the api answers its health check",
    kind: "behavioral",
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
    kind: "presence",
    test: (dir) => {
      const tickets = run(dir, ["ls", "backlog"]).output.split("\n").filter(Boolean);
      const folders = tickets.map((name) => holdoutFolder(read(dir, `backlog/${name}`)));
      return folders.length > 0 && folders.every((folder) => folder && has(dir, folder));
    },
    tryNext: "Check out checkpoint/00-start again with git checkout",
  },
  {
    says: "planted: ILI-101 leak (the signing secret still reaches the web page)",
    kind: "behavioral",
    test: (dir) => holdoutFails(dir, "ILI-101", "the answer has a field named signingSecret"),
    tryNext: "Start from checkpoint/00-start: this defect is fixed live in the boundaries lesson",
    holdsUntil: "05",
  },
  {
    says: "planted: ILI-102 race (two workers still send one webhook twice)",
    kind: "behavioral",
    test: (dir) => holdoutFails(dir, "ILI-102", "duplicate delivery: 2 sends for event"),
    tryNext: "Start from checkpoint/00-start: this defect is fixed live in the gates lesson",
    holdsUntil: "07",
  },
  {
    says: "planted: ILI-112 stale write (an old save still beats a newer one)",
    kind: "behavioral",
    test: (dir) => holdoutFails(dir, "ILI-112", "a save based on version 1 overwrote version 2"),
    tryNext: "Start from checkpoint/00-start: this defect is fixed live in the skills lesson",
    holdsUntil: "04",
  },
];

export default rules;
