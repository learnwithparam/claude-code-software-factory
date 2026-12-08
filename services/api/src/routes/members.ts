// Changing a member's role, and the audit log that records each change.
import { Role } from "@ilinear/schema";
import { Hono } from "hono";
import { z } from "zod";
import { memberFromRow } from "../auth";
import type { AppEnv } from "../env";
import { jsonBody } from "../validate";

type MemberRow = Parameters<typeof memberFromRow>[0];

type AuditRow = {
  id: string;
  actor_id: string;
  member_id: string;
  from_role: string;
  to_role: string;
  at: string;
};

function auditFromRow(row: AuditRow) {
  return {
    id: row.id,
    actorId: row.actor_id,
    memberId: row.member_id,
    from: row.from_role,
    to: row.to_role,
    at: row.at,
  };
}

export const memberRoutes = new Hono<AppEnv>()
  .patch("/members/:id", jsonBody(z.object({ role: Role })), (context) => {
    const db = context.get("db");
    const actor = context.get("member");
    const { role } = context.req.valid("json");
    const target = db
      .query("SELECT * FROM members WHERE id = ? AND workspace_id = ?")
      .get(context.req.param("id"), actor.workspaceId) as MemberRow | null;
    if (!target) return context.json({ error: "member not found" }, 404);
    if (actor.role !== "owner" && actor.role !== "admin") {
      return context.json({ error: "only an owner or admin can change roles" }, 403);
    }
    const changedAt = context.get("now")().toISOString();
    const change = db.transaction(() => {
      db.query("UPDATE members SET role = ? WHERE id = ?").run(role, target.id);
      db.query(
        `INSERT INTO audit_log (id, workspace_id, actor_id, member_id, from_role, to_role, at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        `aud-${crypto.randomUUID()}`,
        actor.workspaceId,
        actor.id,
        target.id,
        target.role,
        role,
        changedAt,
      );
    });
    change();
    const updated = db.query("SELECT * FROM members WHERE id = ?").get(target.id) as MemberRow;
    return context.json(memberFromRow(updated));
  })
  .get("/audit", (context) => {
    const rows = context
      .get("db")
      .query("SELECT * FROM audit_log WHERE workspace_id = ? ORDER BY at DESC, rowid DESC")
      .all(context.get("member").workspaceId) as AuditRow[];
    return context.json(rows.map(auditFromRow));
  });
