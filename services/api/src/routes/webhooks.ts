// Webhooks: where the sync-worker sends issue events for this workspace.
import type { Webhook } from "@ilinear/schema";
import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../env";
import { jsonBody } from "../validate";

const NewWebhook = z.object({ url: z.url({ protocol: /^https?$/ }) });

type WebhookRow = { id: string; workspace_id: string; url: string };

function webhookFromRow(row: WebhookRow): Webhook {
  return { id: row.id, workspaceId: row.workspace_id, url: row.url };
}

export const webhookRoutes = new Hono<AppEnv>()
  .get("/", (context) => {
    const rows = context
      .get("db")
      .query("SELECT * FROM webhooks WHERE workspace_id = ? ORDER BY rowid")
      .all(context.get("member").workspaceId) as WebhookRow[];
    return context.json(rows.map(webhookFromRow));
  })
  .post("/", jsonBody(NewWebhook), (context) => {
    const { url } = context.req.valid("json");
    const row = {
      id: `hook-${crypto.randomUUID()}`,
      workspace_id: context.get("member").workspaceId,
      url,
    };
    context
      .get("db")
      .query("INSERT INTO webhooks (id, workspace_id, url) VALUES (?, ?, ?)")
      .run(row.id, row.workspace_id, row.url);
    return context.json(webhookFromRow(row), 201);
  });
