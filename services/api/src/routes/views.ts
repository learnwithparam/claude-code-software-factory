// Saved views: named filters. Each member saves and lists only their own.
import { FilterSchema, type View } from "@ilinear/schema";
import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../env";
import { jsonBody } from "../validate";

function isFilter(text: string): boolean {
  try {
    return FilterSchema.safeParse(JSON.parse(text)).success;
  } catch {
    return false;
  }
}

const NewView = z.object({
  name: z.string().trim().min(1).max(200),
  filter: z.string().refine(isFilter, "not a valid filter"),
});

export const viewRoutes = new Hono<AppEnv>()
  .get("/", (context) => {
    const views = context
      .get("db")
      .query("SELECT id, name, filter FROM views WHERE member_id = ? ORDER BY created_at, rowid")
      .all(context.get("member").id) as View[];
    return context.json(views);
  })
  .post("/", jsonBody(NewView), (context) => {
    const { name, filter } = context.req.valid("json");
    const view: View = { id: `view-${crypto.randomUUID()}`, name, filter };
    const result = context
      .get("db")
      .query(
        `INSERT INTO views (id, member_id, name, filter, created_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (member_id, name) DO NOTHING`,
      )
      .run(view.id, context.get("member").id, name, filter, context.get("now")().toISOString());
    if (result.changes === 0) {
      return context.json({ error: "you already have a view with this name" }, 409);
    }
    return context.json(view, 201);
  });
