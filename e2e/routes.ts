// Every page route the board has, with what each page must show.
// The list of routes comes from the app itself, so a new page can not hide from the tests.
import { ROUTES, type RouteName } from "../apps/web/src/routes";

export type PageCheck = { heading: string; signedIn: boolean };

export const PAGE_CHECKS: Record<RouteName, PageCheck> = {
  "sign-in": { heading: "Sign in to iLinear", signedIn: false },
  board: { heading: "Board", signedIn: true },
  issue: { heading: "", signedIn: true },
  settings: { heading: "Settings", signedIn: true },
};

export { ROUTES };
