// Search issues by title, key or description.
import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../env";
import { searchIssues } from "../issues";
import { queryOf } from "../validate";

const Words = z.string().trim().min(1);
const SearchQuery = z.object({ q: Words.max(200) });

export const searchRoutes = new Hono<AppEnv>().get("/", queryOf(SearchQuery), (context) => {
  const { q: words } = context.req.valid("query");
  return context.json(searchIssues(context.get("db"), words));
});
