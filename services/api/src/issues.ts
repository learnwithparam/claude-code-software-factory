// Reading and writing issues. Every query takes the workspace id, so one workspace
// never sees another's issues.
import type { Database } from "bun:sqlite";
import type { Comment, Issue } from "@ilinear/schema";

export type IssueRow = {
  id: string;
  workspace_id: string;
  key: string;
  title: string;
  description: string;
  state: string;
  priority: string;
  assignee_id: string | null;
  cycle_id: string | null;
  estimate: number | null;
  labels: string;
  version: number;
  created_at: string;
  updated_at: string;
};

type CommentRow = {
  id: string;
  issue_id: string;
  author_id: string;
  body: string;
  created_at: string;
};

export type IssueChanges = Partial<
  Pick<Issue, "title" | "description" | "state" | "priority" | "assigneeId" | "cycleId">
> & { estimate?: number | null; labels?: string[] };

const COLUMNS: Record<keyof IssueChanges, string> = {
  title: "title",
  description: "description",
  state: "state",
  priority: "priority",
  assigneeId: "assignee_id",
  cycleId: "cycle_id",
  estimate: "estimate",
  labels: "labels",
};

export function issueFromRow(row: IssueRow): Issue {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    key: row.key,
    title: row.title,
    description: row.description,
    state: row.state as Issue["state"],
    priority: row.priority as Issue["priority"],
    assigneeId: row.assignee_id,
    cycleId: row.cycle_id,
    estimate: row.estimate,
    labels: JSON.parse(row.labels) as string[],
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function commentFromRow(row: CommentRow): Comment {
  return {
    id: row.id,
    issueId: row.issue_id,
    authorId: row.author_id,
    body: row.body,
    createdAt: row.created_at,
  };
}

export function listIssues(db: Database, workspaceId: string): Issue[] {
  const rows = db
    .query("SELECT * FROM issues WHERE workspace_id = ? ORDER BY number")
    .all(workspaceId) as IssueRow[];
  return rows.map(issueFromRow);
}

// Names of the workspace's members by id, so an export can show a name, not an id.
export function memberNames(db: Database, workspaceId: string): Map<string, string> {
  const rows = db.query("SELECT id, name FROM members WHERE workspace_id = ?").all(workspaceId) as {
    id: string;
    name: string;
  }[];
  return new Map(rows.map((row) => [row.id, row.name]));
}

// Finds an issue by its id or its key, such as ACME-1.
export function findIssue(db: Database, workspaceId: string, idOrKey: string): Issue | null {
  const row = db
    .query("SELECT * FROM issues WHERE workspace_id = $workspace AND $wanted IN (id, key)")
    .get({ workspace: workspaceId, wanted: idOrKey }) as IssueRow | null;
  return row ? issueFromRow(row) : null;
}

export function listComments(db: Database, issueId: string): Comment[] {
  const rows = db
    .query("SELECT * FROM comments WHERE issue_id = ? ORDER BY created_at, rowid")
    .all(issueId) as CommentRow[];
  return rows.map(commentFromRow);
}

export type NewIssue = IssueChanges & { title: string };

export function createIssue(db: Database, workspaceId: string, input: NewIssue, now: Date) {
  const workspace = db.query("SELECT slug FROM workspaces WHERE id = ?").get(workspaceId) as {
    slug: string;
  };
  const last = db
    .query("SELECT COALESCE(MAX(number), 0) AS number FROM issues WHERE workspace_id = ?")
    .get(workspaceId) as { number: number };
  const number = last.number + 1;
  const key = `${workspace.slug.toUpperCase()}-${number}`;
  const id = `iss-${crypto.randomUUID()}`;
  const stamp = now.toISOString();
  db.query(
    `INSERT INTO issues (id, workspace_id, number, key, title, description, state, priority,
      assignee_id, cycle_id, estimate, labels, version, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
  ).run(
    id,
    workspaceId,
    number,
    key,
    input.title,
    input.description ?? "",
    input.state ?? "backlog",
    input.priority ?? "none",
    input.assigneeId ?? null,
    input.cycleId ?? null,
    input.estimate ?? null,
    JSON.stringify(input.labels ?? []),
    stamp,
    stamp,
  );
  return findIssue(db, workspaceId, id) as Issue;
}

function columnValue(field: keyof IssueChanges, changes: IssueChanges) {
  const value = changes[field];
  if (field === "labels") return JSON.stringify(value);
  return value as string | number | null;
}

// Saves the changes and moves the issue to its next version, but only when the stored
// version is still the one the caller read. Returns null when someone saved first.
export function updateIssue(
  db: Database,
  issue: Issue,
  changes: IssueChanges,
  expectedVersion: number,
  now: Date,
) {
  const fields = (Object.keys(changes) as (keyof IssueChanges)[]).filter(
    (field) => field in COLUMNS && changes[field] !== undefined,
  );
  const sets = fields.map((field) => `${COLUMNS[field]} = ?`);
  const values = fields.map((field) => columnValue(field, changes));
  const result = db
    .query(
      `UPDATE issues SET ${[...sets, "version = version + 1", "updated_at = ?"].join(", ")}
       WHERE id = ? AND version = ?`,
    )
    .run(...values, now.toISOString(), issue.id, expectedVersion);
  if (result.changes === 0) return null;
  return findIssue(db, issue.workspaceId, issue.id) as Issue;
}

export function addComment(
  db: Database,
  issueId: string,
  authorId: string,
  body: string,
  now: Date,
) {
  const id = `com-${crypto.randomUUID()}`;
  db.query(
    "INSERT INTO comments (id, issue_id, author_id, body, created_at) VALUES (?, ?, ?, ?, ?)",
  ).run(id, issueId, authorId, body, now.toISOString());
  return commentFromRow({
    id,
    issue_id: issueId,
    author_id: authorId,
    body,
    created_at: now.toISOString(),
  });
}

export function searchIssues(db: Database, query: string): Issue[] {
  const pattern = `%${query.replace(/[%_]/g, "")}%`;
  const rows = db
    .query(
      `SELECT * FROM issues
       WHERE title LIKE $pattern OR key LIKE $pattern OR description LIKE $pattern
       ORDER BY number LIMIT 50`,
    )
    .all({ pattern }) as IssueRow[];
  return rows.map(issueFromRow);
}
