// Every call to the api goes through here. It adds the token and turns an error
// reply into an ApiError with the api's own plain words.
import type { Comment, Issue, IssueWithComments, Member, Workspace } from "./schema";
import { savedToken } from "./session";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<Shape>(path: string, init: RequestInit = {}): Promise<Shape> {
  const headers = new Headers(init.headers);
  headers.set("authorization", `Bearer ${savedToken() ?? ""}`);
  if (init.body) headers.set("content-type", "application/json");
  const response = await fetch(`/api${path}`, { ...init, headers });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const words = typeof body?.error === "string" ? body.error : `request failed`;
    throw new ApiError(response.status, words);
  }
  return body as Shape;
}

// A list can come back bare or wrapped as { issues: [...] }. Both mean the same list.
function listFrom<Item>(body: unknown, key: string): Item[] {
  if (Array.isArray(body)) return body as Item[];
  const wrapped = (body as Record<string, unknown>)[key];
  return Array.isArray(wrapped) ? (wrapped as Item[]) : [];
}

// One thing can come back bare or wrapped as { issue: {...} }.
function oneFrom<Item>(body: unknown, key: string): Item {
  const wrapped = (body as Record<string, unknown>)[key];
  return (wrapped ?? body) as Item;
}

export type Viewer = { member: Member; workspace: Workspace | null };

// The signed-in member and the workspace they belong to.
export async function fetchViewer(): Promise<Viewer> {
  const member = oneFrom<Member>(await call("/me"), "member");
  const workspaces = await fetchWorkspaces();
  const workspace = workspaces.find((entry) => entry.id === member.workspaceId) ?? null;
  return { member, workspace };
}

export async function fetchWorkspaces(): Promise<Workspace[]> {
  return listFrom<Workspace>(await call("/workspaces"), "workspaces");
}

export async function fetchMembers(): Promise<Member[]> {
  return listFrom<Member>(await call("/members"), "members");
}

export async function fetchIssues(): Promise<Issue[]> {
  return listFrom<Issue>(await call("/issues"), "issues");
}

// Downloads the issues as a CSV file. The board has no filter yet, so a filter is optional.
export async function downloadIssuesCsv(filter?: string): Promise<void> {
  const query = filter ? `?filter=${encodeURIComponent(filter)}` : "";
  const response = await fetch(`/api/issues/export.csv${query}`, {
    headers: { authorization: `Bearer ${savedToken() ?? ""}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ApiError(
      response.status,
      typeof body?.error === "string" ? body.error : "export failed",
    );
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = "issues.csv";
  link.click();
  URL.revokeObjectURL(url);
}

export async function fetchIssue(id: string): Promise<IssueWithComments> {
  const body = await call<Record<string, unknown>>(`/issues/${encodeURIComponent(id)}`);
  const issue = oneFrom<Issue>(body, "issue");
  const comments = listFrom<Comment>(body.comments ?? issue, "comments");
  return { ...issue, comments };
}

export type IssueChange = Partial<Pick<Issue, "priority" | "state">> & { version: number };

export async function updateIssue(id: string, change: IssueChange): Promise<Issue> {
  const body = await call(`/issues/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(change),
  });
  return oneFrom<Issue>(body, "issue");
}

export async function addComment(issueId: string, text: string): Promise<Comment> {
  const body = await call(`/issues/${encodeURIComponent(issueId)}/comments`, {
    method: "POST",
    body: JSON.stringify({ body: text }),
  });
  return oneFrom<Comment>(body, "comment");
}
