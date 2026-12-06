// Checks a request body or query against a Zod shape. A bad request gets 400 with plain words.
import { validator } from "hono/validator";
import type { z } from "zod";

function firstProblem(error: z.ZodError): string {
  const issue = error.issues[0];
  const where = issue.path.join(".");
  return where ? `${where}: ${issue.message}` : issue.message;
}

export function jsonBody<Shape extends z.ZodType>(shape: Shape) {
  return validator("json", (value, context) => {
    const parsed = shape.safeParse(value);
    if (!parsed.success) return context.json({ error: firstProblem(parsed.error) }, 400);
    return parsed.data as z.infer<Shape>;
  });
}

export function queryOf<Shape extends z.ZodType>(shape: Shape) {
  return validator("query", (value, context) => {
    const parsed = shape.safeParse(value);
    if (!parsed.success) return context.json({ error: firstProblem(parsed.error) }, 400);
    return parsed.data as z.infer<Shape>;
  });
}
