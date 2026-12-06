// Runs the sync-worker: drains the outbox, waits a moment, and drains again until stopped.
import { openDb } from "../../api/src/db";
import { httpDeliver } from "./deliver";
import { drainOnce } from "./worker";

const POLL_MS = Number(process.env.POLL_MS ?? 1000);

const db = openDb(process.env.ILINEAR_DB ?? "./ilinear.sqlite");
const deliver = httpDeliver(db);
let running = true;
process.on("SIGINT", () => {
  running = false;
});
process.on("SIGTERM", () => {
  running = false;
});

console.log("sync-worker started");
while (running) {
  const result = await drainOnce(db, deliver);
  if (result.sent + result.failed > 0) console.log(`sent ${result.sent}, failed ${result.failed}`);
  await Bun.sleep(POLL_MS);
}
db.close();
