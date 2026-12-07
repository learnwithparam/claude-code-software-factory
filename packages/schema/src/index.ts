// The shared contracts for iLinear. The api, the sync-worker and the web page all import
// these shapes from here, so a change to one shape shows up everywhere at once.
import { z } from "zod";

// Story points: a whole number, zero or more.
const Points = z.number().int().min(0);

export const Priority = z.enum(["none", "low", "medium", "high", "urgent"]);
export const IssueState = z.enum([
  "backlog",
  "todo",
  "in_progress",
  "in_review",
  "done",
  "canceled",
]);
export const Role = z.enum(["owner", "admin", "member", "guest"]);

export const Workspace = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
});

export const Member = z.object({
  id: z.string(),
  workspaceId: z.string(),
  name: z.string(),
  email: z.string(),
  role: Role,
});

export const Issue = z.object({
  id: z.string(),
  workspaceId: z.string(),
  key: z.string(),
  title: z.string(),
  description: z.string(),
  state: IssueState,
  priority: Priority,
  assigneeId: z.string().nullable(),
  cycleId: z.string().nullable(),
  estimate: Points.nullable(),
  labels: z.array(z.string()),
  version: z.number().int().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const Comment = z.object({
  id: z.string(),
  issueId: z.string(),
  authorId: z.string(),
  body: z.string(),
  createdAt: z.string(),
});

export const Cycle = z.object({
  id: z.string(),
  workspaceId: z.string(),
  name: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
});

export const Webhook = z.object({
  id: z.string(),
  workspaceId: z.string(),
  url: z.string(),
});

// One row per event waiting to be sent to a webhook. The sync-worker sends them.
export const OutboxRow = z.object({
  id: z.string(),
  eventId: z.string(),
  webhookId: z.string(),
  payload: z.string(),
  attempts: z.number().int().min(0),
  status: z.enum(["pending", "sending", "sent", "failed"]),
  nextAttemptAt: z.string(),
});

export const Notification = z.object({
  id: z.string(),
  memberId: z.string(),
  issueId: z.string(),
  kind: z.enum(["assigned", "mentioned", "state_changed", "commented"]),
  readAt: z.string().nullable(),
  createdAt: z.string(),
});

// A filter is a small tree: an "and" or "or" of field checks.
// packages/filter evaluates it in TypeScript; crates/ilinear-engine is the Rust port target.
export type Filter =
  | { and: Filter[] }
  | { or: Filter[] }
  | { field: string; op: "eq" | "neq" | "in" | "gt" | "lt" | "contains"; value: unknown };

export const FilterSchema: z.ZodType<Filter> = z.lazy(() =>
  z.union([
    z.object({ and: z.array(FilterSchema) }),
    z.object({ or: z.array(FilterSchema) }),
    z.object({
      field: z.string(),
      op: z.enum(["eq", "neq", "in", "gt", "lt", "contains"]),
      value: z.unknown(),
    }),
  ]),
);

// A saved view: a named filter that one member keeps for themselves.
export const NewView = z.object({
  name: z.string().trim().min(1).max(80),
  filter: FilterSchema,
});

export const View = z.object({
  id: z.string(),
  name: z.string(),
  filter: FilterSchema,
  createdAt: z.string(),
});

// The factory's run states. The board groups runs by these.
export const RunState = z.enum([
  "queued",
  "triage",
  "spec",
  "build",
  "verify",
  "pr",
  "needs_human",
  "draft_pr",
  "refused",
  "done",
]);

export type Workspace = z.infer<typeof Workspace>;
export type Member = z.infer<typeof Member>;
export type Issue = z.infer<typeof Issue>;
export type Comment = z.infer<typeof Comment>;
export type Cycle = z.infer<typeof Cycle>;
export type Webhook = z.infer<typeof Webhook>;
export type OutboxRow = z.infer<typeof OutboxRow>;
export type Notification = z.infer<typeof Notification>;
export type RunState = z.infer<typeof RunState>;
export type NewView = z.infer<typeof NewView>;
export type View = z.infer<typeof View>;
