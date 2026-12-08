// Tokens: a member swaps their own bearer token for a fresh one.
import { Hono } from "hono";
import type { AppEnv } from "../env";

export const tokenRoutes = new Hono<AppEnv>().post("/rotate", (context) => {
  const db = context.get("db");
  const memberId = context.get("member").id;
  const oldToken = /^Bearer\s+(\S+)$/i.exec(context.req.header("authorization") ?? "")?.[1] ?? "";
  const token = crypto.randomUUID();
  db.transaction(() => {
    db.query("DELETE FROM tokens WHERE token = ? AND member_id = ?").run(oldToken, memberId);
    db.query("INSERT INTO tokens (token, member_id) VALUES (?, ?)").run(token, memberId);
  })();
  return context.json({ token }, 200);
});
