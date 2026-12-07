// Saved views: save a named filter, and list your own.
import { NewView } from "@ilinear/schema";
import { Hono } from "hono";
import type { AppEnv } from "../env";
import { jsonBody } from "../validate";
import { createView, listViews } from "../views";

export const viewRoutes = new Hono<AppEnv>()
  .get("/", (context) => {
    const member = context.get("member");
    return context.json(listViews(context.get("db"), member.workspaceId, member.id));
  })
  .post("/", jsonBody(NewView), (context) => {
    const member = context.get("member");
    const owner = { workspaceId: member.workspaceId, memberId: member.id };
    const view = createView(
      context.get("db"),
      owner,
      context.req.valid("json"),
      context.get("now")(),
    );
    return context.json(view, 201);
  });
