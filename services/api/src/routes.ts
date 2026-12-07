// Request and response shapes for each api route, and a small typed client for scripts
// and tests that call the api over HTTP.
import type {
  Comment,
  Cycle,
  Issue,
  Member,
  NewView,
  View,
  Webhook,
  Workspace,
} from "@ilinear/schema";

type IssueInput = Partial<Pick<Issue, "title" | "description" | "state" | "priority">>;

export type ApiRoutes = {
  "GET /api/health": { query: never; body: never; response: { ok: boolean } };
  "GET /api/me": { query: never; body: never; response: Member };
  "GET /api/workspaces": { query: never; body: never; response: Workspace[] };
  "GET /api/members": { query: never; body: never; response: Member[] };
  "GET /api/issues": { query: { filter?: string }; body: never; response: { issues: Issue[] } };
  "POST /api/issues": { query: never; body: IssueInput & { title: string }; response: Issue };
  "GET /api/issues/:id": { query: never; body: never; response: Issue };
  "PATCH /api/issues/:id": { query: never; body: IssueInput; response: Issue };
  "POST /api/issues/:id/comments": { query: never; body: { text: string }; response: Comment };
  "GET /api/cycles": { query: never; body: never; response: Cycle[] };
  "GET /api/webhooks": { query: never; body: never; response: Webhook[] };
  "GET /api/views": { query: never; body: never; response: View[] };
  "POST /api/views": { query: never; body: NewView; response: View };
};

type RouteName = keyof ApiRoutes;

type CallOptions<Name extends RouteName> = {
  id?: string;
  query?: ApiRoutes[Name]["query"];
  body?: ApiRoutes[Name]["body"];
};

function pathFor(route: string, options: { id?: string; query?: object }): string {
  const path = route.split(" ")[1].replace(":id", encodeURIComponent(options.id ?? ""));
  const pairs = Object.entries(options.query ?? {}).map(([name, value]) => [name, String(value)]);
  const search = new URLSearchParams(pairs).toString();
  return search ? `${path}?${search}` : path;
}

export function apiClient(baseUrl: string, token: string) {
  return {
    async call<Name extends RouteName>(
      route: Name,
      options: CallOptions<Name> = {},
    ): Promise<ApiRoutes[Name]["response"]> {
      const method = route.split(" ")[0];
      const response = await fetch(`${baseUrl}${pathFor(route, options)}`, {
        method,
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
      });
      if (!response.ok) throw new Error(`${route} failed with ${response.status}`);
      return (await response.json()) as ApiRoutes[Name]["response"];
    },
  };
}
