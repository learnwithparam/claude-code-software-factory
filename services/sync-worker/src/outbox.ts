// Reads and updates outbox rows for the worker.
import type { Database } from "bun:sqlite";
import type { OutboxRow } from "@ilinear/schema";
import { retryDelay } from "./backoff";

const BATCH_SIZE = 50;

type Row = {
  id: string;
  event_id: string;
  webhook_id: string;
  payload: string;
  attempts: number;
  status: OutboxRow["status"];
  next_attempt_at: string;
};

function outboxFromRow(row: Row): OutboxRow {
  return {
    id: row.id,
    eventId: row.event_id,
    webhookId: row.webhook_id,
    payload: row.payload,
    attempts: row.attempts,
    status: row.status,
    nextAttemptAt: row.next_attempt_at,
  };
}

export function dueRows(db: Database, now: Date): OutboxRow[] {
  const rows = db
    .query(
      `SELECT * FROM outbox WHERE status = 'pending' AND next_attempt_at <= ?
       ORDER BY next_attempt_at, rowid LIMIT ?`,
    )
    .all(now.toISOString(), BATCH_SIZE) as Row[];
  return rows.map(outboxFromRow);
}

// Moves a row from pending to sending in one statement, so only one worker can win it.
// Returns false when another worker has claimed the row, or tried it and moved it to a later time.
export function claimRow(db: Database, row: OutboxRow, now: Date): boolean {
  const result = db
    .query(
      `UPDATE outbox SET status = 'sending'
       WHERE id = ?
         AND status = 'pending'
         AND attempts = ?
         AND next_attempt_at <= ?`,
    )
    .run(row.id, row.attempts, now.toISOString());
  return result.changes === 1;
}

export function markSent(db: Database, id: string): void {
  db.query("UPDATE outbox SET status = 'sent', last_error = NULL WHERE id = ?").run(id);
}

export function scheduleRetry(db: Database, row: OutboxRow, now: Date, reason: string): void {
  const attempts = row.attempts + 1;
  const nextAttemptAt = new Date(now.getTime() + retryDelay(attempts)).toISOString();
  db.query(
    `UPDATE outbox SET status = 'pending', attempts = ?, next_attempt_at = ?, last_error = ?
     WHERE id = ?`,
  ).run(attempts, nextAttemptAt, reason.slice(0, 500), row.id);
}
