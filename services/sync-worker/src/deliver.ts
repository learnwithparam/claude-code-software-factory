// Sends one outbox row to its webhook as a signed HTTP POST.
// The receiver checks x-ilinear-signature: an HMAC of the canonical body with the workspace key.
import type { Database } from "bun:sqlite";
import { signingKeyFor } from "../../api/src/secrets";
import { canonicalize, sign } from "../../api/src/webhooks/canonical";
import type { Deliver } from "./worker";

const TIMEOUT_MS = 10_000;

type Target = { url: string; workspace_id: string };

export function httpDeliver(db: Database, send: typeof fetch = fetch): Deliver {
  return async (row) => {
    const target = db
      .query("SELECT url, workspace_id FROM webhooks WHERE id = ?")
      .get(row.webhookId) as Target | null;
    if (!target) throw new Error(`webhook ${row.webhookId} no longer exists`);
    const payload: unknown = JSON.parse(row.payload);
    const response = await send(target.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-ilinear-event": row.eventId,
        "x-ilinear-signature": sign(payload, signingKeyFor(target.workspace_id)),
      },
      body: canonicalize(payload),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`webhook answered ${response.status}`);
  };
}
