// One pass over the outbox: send every row that is due, once.
// A failed send goes back to pending with a later time, so it is tried again.
import type { Database } from "bun:sqlite";
import type { OutboxRow } from "@ilinear/schema";
import { claimRow, dueRows, markSent, scheduleRetry } from "./outbox";

export type Deliver = (row: OutboxRow) => Promise<void>;

export type DrainResult = { sent: number; failed: number };

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function drainOnce(
  db: Database,
  deliver: Deliver,
  now: Date = new Date(),
): Promise<DrainResult> {
  const result: DrainResult = { sent: 0, failed: 0 };
  for (const due of dueRows(db, now)) {
    const row = claimRow(db, due.id, now);
    // Another worker took this row after we listed it.
    if (!row) continue;
    try {
      await deliver(row);
      markSent(db, row.id);
      result.sent += 1;
    } catch (error) {
      scheduleRetry(db, row, now, reasonOf(error));
      result.failed += 1;
    }
  }
  return result;
}
