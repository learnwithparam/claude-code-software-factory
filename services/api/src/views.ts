// Reading and writing saved views. Every query takes the workspace id and the member id,
// so a member only ever sees their own views.
import type { Database } from "bun:sqlite";
import type { Filter, View } from "@ilinear/schema";

type ViewRow = {
  id: string;
  name: string;
  filter: string;
  created_at: string;
};

function viewFromRow(row: ViewRow): View {
  return {
    id: row.id,
    name: row.name,
    filter: JSON.parse(row.filter) as Filter,
    createdAt: row.created_at,
  };
}

export function listViews(db: Database, workspaceId: string, memberId: string): View[] {
  const rows = db
    .query(
      "SELECT id, name, filter, created_at FROM views WHERE workspace_id = ? AND member_id = ? ORDER BY created_at, id",
    )
    .all(workspaceId, memberId) as ViewRow[];
  return rows.map(viewFromRow);
}

export function createView(
  db: Database,
  owner: { workspaceId: string; memberId: string },
  input: { name: string; filter: Filter },
  now: Date,
): View {
  const id = `view-${crypto.randomUUID()}`;
  const createdAt = now.toISOString();
  db.query(
    "INSERT INTO views (id, workspace_id, member_id, name, filter, created_at) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(id, owner.workspaceId, owner.memberId, input.name, JSON.stringify(input.filter), createdAt);
  return { id, name: input.name, filter: input.filter, createdAt };
}
