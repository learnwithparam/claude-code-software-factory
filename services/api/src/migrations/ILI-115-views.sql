-- Saved views: a named filter that belongs to one member of one workspace.
CREATE TABLE IF NOT EXISTS views (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id),
  member_id TEXT NOT NULL REFERENCES members(id),
  name TEXT NOT NULL,
  filter TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS views_by_member ON views(workspace_id, member_id, created_at);
