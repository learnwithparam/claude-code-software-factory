// The iLinear api: a Hono app over one database.
import type { Database } from "bun:sqlite";
import { Hono } from "hono";
import { requireMember } from "./auth";
import type { AppEnv, AppOptions } from "./env";
import { requestLogger } from "./logger";
import { cycleRoutes } from "./routes/cycles";
import { issueRoutes } from "./routes/issues";
import { memberRoutes } from "./routes/members";
import { searchRoutes } from "./routes/search";
import { tokenRoutes } from "./routes/tokens";
import { webhookRoutes } from "./routes/webhooks";
import { workspaceRoutes } from "./routes/workspaces";

export type { AppOptions } from "./env";

export function createApp(db: Database, options: AppOptions = {}) {
  const now = options.now ?? (() => new Date());
  const app = new Hono<AppEnv>();
  app.use(requestLogger(options.log ?? console.log));
  app.use("/api/*", async (context, next) => {
    context.set("db", db);
    context.set("now", now);
    await next();
  });
  app.onError((error, context) => {
    console.error(error);
    return context.json({ error: "something went wrong on our side" }, 500);
  });
  app.notFound((context) => context.json({ error: "not found" }, 404));
  return app
    .get("/api/health", (context) => context.json({ ok: true }))
    .use("/api/*", requireMember)
    .route("/api", workspaceRoutes)
    .route("/api/issues", issueRoutes)
    .route("/api/cycles", cycleRoutes)
    .route("/api/search", searchRoutes)
    .route("/api", memberRoutes)
    .route("/api/webhooks", webhookRoutes)
    .route("/api/tokens", tokenRoutes);
}

export type App = ReturnType<typeof createApp>;
