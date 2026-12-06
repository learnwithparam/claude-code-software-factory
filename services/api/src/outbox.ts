// Every change to an issue becomes one outbox row per webhook in its workspace.
// The sync-worker reads the outbox and sends the rows, so a slow webhook never slows the api.
import type { Database } from "bun:sqlite";

export type IssueEvent = {
  type: "issue.created" | "issue.updated" | "comment.created";
  workspaceId: string;
  data: unknown;
};

export function enqueueEvent(db: Database, event: IssueEvent, now: Date): string {
  const eventId = `evt-${crypto.randomUUID()}`;
  const payload = JSON.stringify({ id: eventId, at: now.toISOString(), ...event });
  const webhooks = db
    .query("SELECT id FROM webhooks WHERE workspace_id = ?")
    .all(event.workspaceId) as { id: string }[];
  const insert = db.query(
    `INSERT INTO outbox (id, event_id, webhook_id, payload, attempts, status, next_attempt_at)
     VALUES (?, ?, ?, ?, 0, 'pending', ?)`,
  );
  for (const webhook of webhooks) {
    insert.run(`out-${crypto.randomUUID()}`, eventId, webhook.id, payload, now.toISOString());
  }
  return eventId;
}
