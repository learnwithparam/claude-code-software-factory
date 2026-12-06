// Demo data: two workspaces, four people, 32 issues and one active cycle each.
// The tokens are made-up demo values that only work against this local database.
import type { Database } from "bun:sqlite";

const DAY_MS = 24 * 60 * 60 * 1000;

const STATES = ["backlog", "todo", "in_progress", "in_review", "done", "canceled"];
const PRIORITIES = ["none", "low", "medium", "high", "urgent"];
const LABELS = [["bug"], ["feature"], [], ["bug", "web"], ["api"], ["design"]];

const ACME_TITLES = [
  "Login fails on Safari after password reset",
  "Add dark mode to the board",
  "Board is slow with 500 issues",
  "Typo in the invite email",
  "Export issues to CSV",
  "Keyboard shortcut to assign to me",
  "Webhook retries do not stop",
  "Show cycle progress on the sidebar",
  "Avatar upload rejects PNG files",
  "Search ignores issue keys",
  "Drag and drop loses the priority",
  "Add due dates to issues",
  "Comment box loses text on refresh",
  "Mention people in comments",
  "Filter by label",
  "Archive finished cycles",
  "Mobile layout cuts off the title",
  "Rate limit the public api",
  "Onboarding checklist for new teams",
  "Copy issue link button",
  "Slack alert when an urgent issue opens",
  "Sort the board by estimate",
  "Empty state for a new workspace",
  "Remember the last open view",
];

const GLOBEX_TITLES = [
  "Invoice page shows the wrong total",
  "Add two factor sign in",
  "Reports load slowly on Monday",
  "Bulk edit issue state",
  "Fix broken link in the footer",
  "Single sign on for the sales team",
  "Audit who changed a priority",
  "Weekly digest email",
];

type People = { owner: string; others: string[] };

function addWorkspace(db: Database, id: string, name: string, slug: string) {
  db.query("INSERT INTO workspaces (id, name, slug) VALUES (?, ?, ?)").run(id, name, slug);
}

function addMember(db: Database, member: [string, string, string, string]) {
  const [id, workspaceId, name, role] = member;
  const email = `${id}@${workspaceId.replace("ws-", "")}.example`;
  db.query("INSERT INTO members (id, workspace_id, name, email, role) VALUES (?, ?, ?, ?, ?)").run(
    id,
    workspaceId,
    name,
    email,
    role,
  );
  db.query("INSERT INTO tokens (token, member_id) VALUES (?, ?)").run(`demo-${id}`, id);
}

function addCycle(db: Database, workspaceId: string, now: Date): string {
  const id = `cycle-${workspaceId.replace("ws-", "")}-1`;
  const startsAt = new Date(now.getTime() - 7 * DAY_MS).toISOString();
  const endsAt = new Date(now.getTime() + 7 * DAY_MS).toISOString();
  db.query(
    "INSERT INTO cycles (id, workspace_id, name, starts_at, ends_at) VALUES (?, ?, ?, ?, ?)",
  ).run(id, workspaceId, "Cycle 1", startsAt, endsAt);
  return id;
}

function addIssues(db: Database, workspace: [string, string], titles: string[], people: People) {
  const [workspaceId, prefix] = workspace;
  const cycleId = `cycle-${prefix.toLowerCase()}-1`;
  const assignees = [people.owner, ...people.others, null];
  const insert = db.query(
    `INSERT INTO issues (id, workspace_id, number, key, title, description, state, priority,
      assignee_id, cycle_id, estimate, labels, version, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
  );
  titles.forEach((title, index) => {
    const number = index + 1;
    const key = `${prefix}-${number}`;
    const stamp = new Date(Date.UTC(2026, 10, 1 + index)).toISOString();
    insert.run(
      `iss-${key.toLowerCase()}`,
      workspaceId,
      number,
      key,
      title,
      `Details for ${key}.`,
      STATES[index % STATES.length],
      PRIORITIES[index % PRIORITIES.length],
      assignees[index % assignees.length],
      index % 3 === 0 ? null : cycleId,
      index % 4 === 3 ? null : (index % 5) + 1,
      JSON.stringify(LABELS[index % LABELS.length]),
      stamp,
      stamp,
    );
  });
}

export function seed(db: Database, now: Date = new Date()): void {
  db.transaction(() => {
    addWorkspace(db, "ws-acme", "Acme", "acme");
    addWorkspace(db, "ws-globex", "Globex", "globex");
    addMember(db, ["alice", "ws-acme", "Alice Park", "owner"]);
    addMember(db, ["bob", "ws-acme", "Bob Diaz", "member"]);
    addMember(db, ["gina", "ws-acme", "Gina Rossi", "guest"]);
    addMember(db, ["carol", "ws-globex", "Carol Chen", "owner"]);
    addCycle(db, "ws-acme", now);
    addCycle(db, "ws-globex", now);
    addIssues(db, ["ws-acme", "ACME"], ACME_TITLES, { owner: "alice", others: ["bob"] });
    addIssues(db, ["ws-globex", "GLOBEX"], GLOBEX_TITLES, { owner: "carol", others: [] });
    const webhook = db.query("INSERT INTO webhooks (id, workspace_id, url) VALUES (?, ?, ?)");
    webhook.run("hook-acme", "ws-acme", "http://127.0.0.1:4319/hooks/acme");
    webhook.run("hook-globex", "ws-globex", "http://127.0.0.1:4319/hooks/globex");
  })();
}
