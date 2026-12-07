// The caller's own workspace and the people in it.
import type { Database } from "bun:sqlite";
import type { Workspace } from "@ilinear/schema";
import { Hono } from "hono";
import { memberFromRow } from "../auth";
import type { AppEnv } from "../env";

type MemberRow = Parameters<typeof memberFromRow>[0];

function workspaceById(db: Database, id: string): Workspace | null {
  const query = db.query("SELECT id, name, slug FROM workspaces WHERE id = ?");
  return query.get(id) as Workspace | null;
}

export const workspaceRoutes = new Hono<AppEnv>()
  .get("/me", (context) => {
    const member = context.get("member");
    const workspace = workspaceById(context.get("db"), member.workspaceId);
    return context.json({ member, workspace });
  })
  .get("/workspaces", (context) => {
    const workspace = workspaceById(context.get("db"), context.get("member").workspaceId);
    if (!workspace) return context.json([]);
    // Only public fields. The webhook signing secret never leaves the server.
    return context.json([{ id: workspace.id, name: workspace.name, slug: workspace.slug }]);
  })
  .get("/members", (context) => {
    const rows = context
      .get("db")
      .query("SELECT * FROM members WHERE workspace_id = ? ORDER BY name")
      .all(context.get("member").workspaceId) as MemberRow[];
    return context.json(rows.map(memberFromRow));
  });
