-- Saved views: a named filter that belongs to one member.
CREATE TABLE IF NOT EXISTS views (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES members(id),
  name TEXT NOT NULL,
  filter TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (member_id, name)
);
