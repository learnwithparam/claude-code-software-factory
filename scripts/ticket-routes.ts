// Every api route a hidden test calls must be one the app serves today, or one its ticket names.
// A ticket that says PATCH /api/members/:id/role while the hidden test calls PATCH /api/members/bob
// sends a builder the wrong way: this finds that drift before a run does.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type Route = { method: string; pattern: RegExp };
export type Drift = { ticket: string; method: string; path: string };

const METHODS = "GET|POST|PATCH|PUT|DELETE";
const NAMED_ROUTE = new RegExp(`\\b(${METHODS}) (/api/[\\w/:.-]*)`, "g");
const CALLED_ROUTE = new RegExp(`"(${METHODS})",\\s*[\`"](/api/[^\`"?]*)`, "g");
const ANY_REST = "(/" + "." + "*)?";

// "/api/members/:id" becomes a pattern that matches "/api/members/bob".
export function routePattern(path: string): RegExp {
  const parameters = path.replace(/:\w+/g, "[^/]+").replace(/\/\*$/, ANY_REST);
  return new RegExp(`^${parameters}$`);
}

// A template part such as ${key} stands for one path segment.
const concrete = (path: string) => path.replace(/\$\{[^}]*\}/g, "x");

export function namedRoutes(text: string): Route[] {
  return [...text.matchAll(NAMED_ROUTE)].map((match) => ({
    method: match[1] ?? "",
    pattern: routePattern(match[2] ?? ""),
  }));
}

// Each api call a hidden test makes, as method and path, once each.
function calledRoutes(folder: string): { method: string; path: string }[] {
  const calls = new Map<string, { method: string; path: string }>();
  for (const test of readdirSync(folder).filter((name) => name.endsWith(".ts"))) {
    for (const match of readFileSync(join(folder, test), "utf8").matchAll(CALLED_ROUTE)) {
      const call = { method: match[1] ?? "", path: match[2] ?? "" };
      calls.set(`${call.method} ${call.path}`, call);
    }
  }
  return [...calls.values()];
}

// Compares each ticket's hidden tests with the routes the ticket and its child tickets name.
export function findDrift(root: string, served: Route[]): Drift[] {
  const tickets = readdirSync(join(root, "backlog")).filter((name) => name.endsWith(".md"));
  const drift: Drift[] = [];
  for (const file of tickets) {
    const ticket = file.replace(/\.md$/, "");
    const folder = join(root, "holdout", ticket);
    if (!existsSync(folder)) continue;
    const family = tickets
      .filter((name) => name.startsWith(ticket))
      .map((name) => readFileSync(join(root, "backlog", name), "utf8"))
      .join("\n");
    const known = [...served, ...namedRoutes(family)];
    for (const call of calledRoutes(folder)) {
      const matched = known.some(
        (route) => route.method === call.method && route.pattern.test(concrete(call.path)),
      );
      if (!matched) drift.push({ ticket, ...call });
    }
  }
  return drift;
}

// The routes the real app serves, read from Hono's own route list.
export async function servedRoutes(root: string): Promise<Route[]> {
  const { openDb } = await import(join(root, "services/api/src/db.ts"));
  const { createApp } = await import(join(root, "services/api/src/app.ts"));
  const app = createApp(openDb(), { log: () => {} });
  const routes = app.routes as { method: string; path: string }[];
  return routes
    .filter((route) => route.method !== "ALL")
    .map((route) => ({ method: route.method, pattern: routePattern(route.path) }));
}

if (import.meta.main) {
  const root = process.cwd();
  const drift = findDrift(root, await servedRoutes(root));
  for (const item of drift) {
    console.error(`  ${item.ticket}: the hidden test calls ${item.method} ${item.path},`);
    console.error("    but the app does not serve it and the ticket never names it.");
  }
  if (drift.length > 0) {
    console.error(
      `${drift.length} route(s) differ. Name the route in the ticket, as the test calls it.`,
    );
    process.exit(1);
  }
  console.log("ticket routes: every route a hidden test calls is served or named in its ticket.");
}
