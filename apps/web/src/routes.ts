// Every page of the board. The address after # picks the page, so a reload on any
// page works without the server knowing about pages at all.
export type RouteName = "sign-in" | "board" | "issue" | "settings";

export type Route = { name: RouteName; pattern: string; title: string };

export const ROUTES: Route[] = [
  { name: "sign-in", pattern: "#/sign-in", title: "Sign in" },
  { name: "board", pattern: "#/board", title: "Board" },
  { name: "issue", pattern: "#/issues/:id", title: "Issue" },
  { name: "settings", pattern: "#/settings", title: "Settings" },
];

export type Match = { name: RouteName; id: string | null };

function matches(pattern: string, hash: string): string | null | false {
  const patternParts = pattern.split("/");
  const hashParts = hash.split("/");
  if (patternParts.length !== hashParts.length) return false;
  let id: string | null = null;
  for (const [index, part] of patternParts.entries()) {
    const actual = hashParts[index];
    if (part === ":id") id = decodeURIComponent(actual);
    else if (part !== actual) return false;
  }
  return id;
}

// Finds the page for an address. Anything unknown goes to the board.
export function matchRoute(hash: string): Match {
  const [path] = hash.split("?");
  for (const route of ROUTES) {
    const found = matches(route.pattern, path);
    if (found !== false) return { name: route.name, id: found };
  }
  return { name: "board", id: null };
}

export function issueHref(id: string): string {
  return `#/issues/${encodeURIComponent(id)}`;
}
