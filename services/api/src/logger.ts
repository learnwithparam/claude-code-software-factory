// The request log. With DEBUG=1 it writes one line per request with its headers,
// which helps when a browser or proxy sends something unexpected.
import type { MiddlewareHandler } from "hono";

export function requestLogger(write: (line: string) => void): MiddlewareHandler {
  return async (context, next) => {
    const started = performance.now();
    await next();
    if (process.env.DEBUG !== "1") return;
    const headers = context.req.header();
    const took = Math.round(performance.now() - started);
    const summary = `${context.req.method} ${context.req.path} ${context.res.status} ${took}ms`;
    write(`${summary} headers=${JSON.stringify(headers)}`);
  };
}
