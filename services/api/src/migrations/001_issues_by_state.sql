-- The board lists the issues of one workspace in one state, so index both.
CREATE INDEX IF NOT EXISTS issues_by_state ON issues(workspace_id, state);
