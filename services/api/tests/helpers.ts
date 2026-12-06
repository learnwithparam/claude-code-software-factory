// A fresh seeded app for each test, and a short way to call it as one of the demo people.
import { createApp } from "../src/app";
import { openDb, seed } from "../src/db";

export function freshApp() {
  const db = openDb();
  seed(db, new Date("2026-12-06T12:00:00.000Z"));
  return { db, app: createApp(db, { log: () => {} }) };
}

type App = ReturnType<typeof freshApp>["app"];

export async function call(app: App, who: string, method: string, path: string, body?: unknown) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (who) headers.authorization = `Bearer demo-${who}`;
  const response = await app.request(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}
