// Cycles: time boxes of work for one workspace.
import type { Cycle } from "@ilinear/schema";
import { Hono } from "hono";
import type { AppEnv } from "../env";

type CycleRow = {
  id: string;
  workspace_id: string;
  name: string;
  starts_at: string;
  ends_at: string;
};

function cycleFromRow(row: CycleRow): Cycle {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
  };
}

export const cycleRoutes = new Hono<AppEnv>().get("/", (context) => {
  const rows = context
    .get("db")
    .query("SELECT * FROM cycles WHERE workspace_id = ? ORDER BY starts_at")
    .all(context.get("member").workspaceId) as CycleRow[];
  return context.json(rows.map(cycleFromRow));
});
