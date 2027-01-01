// Issues: list with a filter, create, read with comments, change, and comment.
import { FilterSchema, IssueState, Priority } from "@ilinear/schema";
import { Hono } from "hono";
import { z } from "zod";
import { toCsv } from "../csv";
import type { AppEnv } from "../env";
import { matches } from "../filter";
import {
  addComment,
  createIssue,
  findIssue,
  listComments,
  listIssues,
  updateIssue,
} from "../issues";
import { enqueueEvent } from "../outbox";
import { branchName } from "../slug";
import { jsonBody, queryOf } from "../validate";

const Title = z.string().trim().min(1);
const Estimate = z.number().int().nonnegative();
const OptionalId = z.string().nullish();

const Editable = z.object({
  description: z.string().max(20_000).optional(),
  state: IssueState.optional(),
  priority: Priority.optional(),
  assigneeId: OptionalId,
  cycleId: OptionalId,
  estimate: Estimate.nullish(),
  labels: z.array(z.string()).optional(),
});

const NewIssue = Editable.extend({ title: Title.max(200) });

const IssuePatch = Editable.extend({
  title: Title.max(200).optional(),
  version: z.number().int().positive(),
});

const NewComment = z.object({ body: Title.max(10_000) });

const ListQuery = z.object({ filter: z.string().optional() });

function parseFilter(text: string | undefined) {
  if (!text) return { filter: null };
  try {
    const parsed = FilterSchema.safeParse(JSON.parse(text));
    return parsed.success ? { filter: parsed.data } : { problem: "filter is not a valid filter" };
  } catch {
    return { problem: "filter is not valid JSON" };
  }
}

export const issueRoutes = new Hono<AppEnv>()
  .get("/", queryOf(ListQuery), (context) => {
    const parsed = parseFilter(context.req.valid("query").filter);
    if (parsed.problem) return context.json({ error: parsed.problem }, 400);
    const issues = listIssues(context.get("db"), context.get("member").workspaceId);
    const filter = parsed.filter;
    return context.json(filter ? issues.filter((issue) => matches(issue, filter)) : issues);
  })
  .post("/", jsonBody(NewIssue), (context) => {
    const db = context.get("db");
    const member = context.get("member");
    const now = context.get("now")();
    const issue = db.transaction(() => {
      const created = createIssue(db, member.workspaceId, context.req.valid("json"), now);
      const event = { type: "issue.created" as const, workspaceId: member.workspaceId };
      enqueueEvent(db, { ...event, data: created }, now);
      return created;
    })();
    return context.json(issue, 201);
  })
  // Above "/:id", which would otherwise read "export.csv" as an issue id.
  .get("/export.csv", queryOf(ListQuery), (context) => {
    const parsed = parseFilter(context.req.valid("query").filter);
    if (parsed.problem) return context.json({ error: parsed.problem }, 400);
    const db = context.get("db");
    const { workspaceId } = context.get("member");
    const filter = parsed.filter;
    const all = listIssues(db, workspaceId);
    const issues = filter ? all.filter((issue) => matches(issue, filter)) : all;
    const members = db
      .query("SELECT id, name FROM members WHERE workspace_id = ?")
      .all(workspaceId) as { id: string; name: string }[];
    const names = new Map(members.map((member) => [member.id, member.name]));
    const rows = issues.map((issue) => [
      issue.key,
      issue.title,
      issue.state,
      issue.priority,
      names.get(issue.assigneeId ?? "") ?? "",
      String(issue.estimate ?? ""),
    ]);
    const header = ["key", "title", "state", "priority", "assignee", "estimate"];
    return context.body(toCsv([header, ...rows]), 200, {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="issues.csv"',
    });
  })
  .get("/:id", (context) => {
    const db = context.get("db");
    const issue = findIssue(db, context.get("member").workspaceId, context.req.param("id"));
    if (!issue) return context.json({ error: "issue not found" }, 404);
    const comments = listComments(db, issue.id);
    return context.json({ ...issue, branchName: branchName(issue.key, issue.title), comments });
  })
  .patch("/:id", jsonBody(IssuePatch), (context) => {
    const db = context.get("db");
    const member = context.get("member");
    const now = context.get("now")();
    const issue = findIssue(db, member.workspaceId, context.req.param("id"));
    if (!issue) return context.json({ error: "issue not found" }, 404);
    const { version, ...changes } = context.req.valid("json");
    const updated = db.transaction(() => {
      const saved = updateIssue(db, issue, changes, version, now);
      if (!saved) return null;
      const event = { type: "issue.updated" as const, workspaceId: member.workspaceId };
      enqueueEvent(db, { ...event, data: saved }, now);
      return saved;
    })();
    if (!updated) {
      return context.json(
        { error: "the issue changed since you loaded it; reload and try again" },
        409,
      );
    }
    return context.json(updated, 200);
  })
  .post("/:id/comments", jsonBody(NewComment), (context) => {
    const db = context.get("db");
    const member = context.get("member");
    const now = context.get("now")();
    const issue = findIssue(db, member.workspaceId, context.req.param("id"));
    if (!issue) return context.json({ error: "issue not found" }, 404);
    const comment = db.transaction(() => {
      const added = addComment(db, issue.id, member.id, context.req.valid("json").body, now);
      const event = { type: "comment.created" as const, workspaceId: member.workspaceId };
      enqueueEvent(db, { ...event, data: added }, now);
      return added;
    })();
    return context.json(comment, 201);
  });
