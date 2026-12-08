// Demo data: two workspaces, four people, 32 issues and one active cycle each.
// The tokens are made-up demo values that only work against this local database.
import type { Database } from "bun:sqlite";

const DAY_MS = 24 * 60 * 60 * 1000;

const STATES = ["backlog", "todo", "in_progress", "in_review", "done", "canceled"];
const PRIORITIES = ["none", "low", "medium", "high", "urgent"];
const LABELS = [["bug"], ["feature"], [], ["bug", "web"], ["api"], ["design"]];

const ACME_TITLES: [string, string][] = [
  [
    "Login fails on Safari after password reset",
    "After a reset, Safari users land back on the sign-in page with no error. Chrome and " +
      "Firefox sign in fine with the new password.",
  ],
  [
    "Add dark mode to the board",
    "Several teams work late and asked for a dark theme. Follow the system setting first, " +
      "with a switch in the side bar to override it.",
  ],
  [
    "Board is slow with 500 issues",
    "Opening the board for a workspace with 500 issues takes about four seconds, and " +
      "scrolling a column stutters.",
  ],
  [
    "Typo in the invite email",
    'The invite email says "You have been invitied". Fix the spelling in the template.',
  ],
  [
    "Export issues to CSV",
    "Managers want the issue list in a spreadsheet for planning. Export the current board " +
      "with key, title, state, priority and assignee.",
  ],
  [
    "Keyboard shortcut to assign to me",
    "Pressing I on an open issue should assign it to whoever is signed in.",
  ],
  [
    "Webhook retries do not stop",
    "A webhook that keeps failing is retried forever. Stop after five tries and mark the " +
      "delivery as failed.",
  ],
  [
    "Show cycle progress on the sidebar",
    "Show how much of the current cycle is done, as a small bar under the workspace name.",
  ],
  [
    "Avatar upload rejects PNG files",
    'Uploading a PNG avatar shows "file type not allowed". JPEG works.',
  ],
  [
    "Search ignores issue keys",
    "Typing an issue key in search finds nothing. Search should match the key as well as the " +
      "title.",
  ],
  [
    "Drag and drop loses the priority",
    "Moving a card to another column resets its priority to none.",
  ],
  [
    "Add due dates to issues",
    "Let people set a due date on an issue and show it on the card when it is close.",
  ],
  [
    "Comment box loses text on refresh",
    "A half-written comment is gone after a page refresh. Keep the draft until it is sent.",
  ],
  [
    "Mention people in comments",
    "Typing @ in a comment should list the members of the workspace and notify the one picked.",
  ],
  ["Filter by label", "Add a label filter to the board so a team can see only its own work."],
  [
    "Archive finished cycles",
    "Old cycles clutter the cycle list. Move cycles that ended more than a month ago into an " +
      "archive.",
  ],
  [
    "Mobile layout cuts off the title",
    "On a phone, long issue titles run off the edge of the card instead of wrapping.",
  ],
  [
    "Rate limit the public api",
    "One client sent 40,000 requests in a minute last week. Limit each token to 600 requests " +
      "a minute.",
  ],
  [
    "Onboarding checklist for new teams",
    "A new workspace should see a short checklist: invite people, create an issue, connect a " +
      "webhook.",
  ],
  ["Copy issue link button", "Add a button on the issue page that copies a link to the issue."],
  [
    "Slack alert when an urgent issue opens",
    "Post to the team channel when someone opens an issue with urgent priority.",
  ],
  ["Sort the board by estimate", "Let people sort each column by estimate, largest first."],
  [
    "Empty state for a new workspace",
    "A new workspace shows six empty columns. Explain what to do first and offer to create an " +
      "issue.",
  ],
  [
    "Remember the last open view",
    "Opening iLinear should return to the page you had open last time.",
  ],
];

const GLOBEX_TITLES: [string, string][] = [
  [
    "Invoice page shows the wrong total",
    "The invoice total leaves out tax for customers outside the EU.",
  ],
  ["Add two factor sign in", "Offer sign-in codes from an authenticator app for every member."],
  [
    "Reports load slowly on Monday",
    "Weekly reports take over a minute to load on Monday mornings, when every team opens them.",
  ],
  ["Bulk edit issue state", "Select several issues and move them to a new state in one step."],
  ["Fix broken link in the footer", "The privacy link in the footer returns a 404."],
  [
    "Single sign on for the sales team",
    "Sales wants to sign in with the company identity provider.",
  ],
  [
    "Audit who changed a priority",
    "Keep a history of priority changes, with who made each change and when.",
  ],
  ["Weekly digest email", "Send each member a Monday email listing the issues assigned to them."],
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

function addIssues(
  db: Database,
  workspace: [string, string],
  titles: [string, string][],
  people: People,
) {
  const [workspaceId, prefix] = workspace;
  const cycleId = `cycle-${prefix.toLowerCase()}-1`;
  const assignees = [people.owner, ...people.others, null];
  const insert = db.query(
    `INSERT INTO issues (id, workspace_id, number, key, title, description, state, priority,
      assignee_id, cycle_id, estimate, labels, version, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
  );
  titles.forEach(([title, description], index) => {
    const number = index + 1;
    const key = `${prefix}-${number}`;
    const stamp = new Date(Date.UTC(2026, 10, 1 + index)).toISOString();
    insert.run(
      `iss-${key.toLowerCase()}`,
      workspaceId,
      number,
      key,
      title,
      description,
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
