// Issues: list with a filter, export as CSV, create, read with comments, change, and comment.
import type { Database } from "bun:sqlite";
import { type Filter, FilterSchema, IssueState, Priority } from "@ilinear/schema";
import { Hono } from "hono";
import { z } from "zod";
import { issuesToCsv } from "../csv";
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

// The workspace's issues that the filter keeps. No filter keeps them all.
function filteredIssues(db: Database, workspaceId: string, filter: Filter | null | undefined) {
  const issues = listIssues(db, workspaceId);
  return filter ? issues.filter((issue) => matches(issue, filter)) : issues;
}

type NameRow = { id: string; name: string };

function memberNames(db: Database, workspaceId: string): Map<string, string> {
  const query = db.query("SELECT id, name FROM members WHERE workspace_id = ?");
  const rows = query.all(workspaceId) as NameRow[];
  return new Map(rows.map((row) => [row.id, row.name]));
}

export const issueRoutes = new Hono<AppEnv>()
  .get("/", queryOf(ListQuery), (context) => {
    const parsed = parseFilter(context.req.valid("query").filter);
    if (parsed.problem) return context.json({ error: parsed.problem }, 400);
    const { workspaceId } = context.get("member");
    return context.json(filteredIssues(context.get("db"), workspaceId, parsed.filter));
  })
  // Must come before /:id, which would read export.csv as an issue id.
  .get("/export.csv", queryOf(ListQuery), (context) => {
    const parsed = parseFilter(context.req.valid("query").filter);
    if (parsed.problem) return context.json({ error: parsed.problem }, 400);
    const db = context.get("db");
    const { workspaceId } = context.get("member");
    const issues = filteredIssues(db, workspaceId, parsed.filter);
    return context.body(issuesToCsv(issues, memberNames(db, workspaceId)), 200, {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="issues.csv"',
    });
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
