// Starts the api. ILINEAR_DB picks the database file (seeded when empty), PORT the port.
// When apps/web/dist exists, the built web page is served for every path outside /api.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { Hono } from "hono";
import { serveStatic } from "hono/bun";
import { createApp } from "./app";
import { isEmpty, openDb, seed } from "./db";

const WEB_DIST = join(import.meta.dir, "..", "..", "..", "apps", "web", "dist");

const db = openDb(process.env.ILINEAR_DB ?? "./ilinear.sqlite");
if (isEmpty(db)) seed(db);

const server = new Hono();
server.route("/", createApp(db));
if (existsSync(WEB_DIST)) {
  server.use("/*", serveStatic({ root: WEB_DIST }));
  server.get("/*", serveStatic({ path: join(WEB_DIST, "index.html") }));
}

const port = Number(process.env.PORT ?? 3000);
Bun.serve({ port, fetch: server.fetch });
console.log(`iLinear api on http://localhost:${port}`);
