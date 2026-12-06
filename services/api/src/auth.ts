// Bearer token auth. The token picks the member, and the member's workspace scopes every query.
import type { Database } from "bun:sqlite";
import type { Member } from "@ilinear/schema";
import { createMiddleware } from "hono/factory";
import type { AppEnv } from "./env";

type MemberRow = { id: string; workspace_id: string; name: string; email: string; role: string };

export function memberFromRow(row: MemberRow): Member {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    email: row.email,
    role: row.role as Member["role"],
  };
}

export function memberForToken(db: Database, token: string): Member | null {
  const row = db
    .query(
      `SELECT members.* FROM tokens JOIN members ON members.id = tokens.member_id
       WHERE tokens.token = ?`,
    )
    .get(token) as MemberRow | null;
  return row ? memberFromRow(row) : null;
}

function bearerToken(header: string | undefined): string | null {
  const match = /^Bearer\s+(\S+)$/i.exec(header ?? "");
  return match ? match[1] : null;
}

export const requireMember = createMiddleware<AppEnv>(async (context, next) => {
  const token = bearerToken(context.req.header("authorization"));
  const member = token ? memberForToken(context.get("db"), token) : null;
  if (!member) return context.json({ error: "sign in first: send a valid bearer token" }, 401);
  context.set("member", member);
  await next();
});
