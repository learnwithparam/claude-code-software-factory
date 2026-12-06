// ILI-101: the webhook signing key must stay on the server. The api must not send it, and the
// web page must not import server code (that would bundle the key into the browser).

import type { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { load, pathIn } from "../lib";

type App = { request: (path: string, init?: RequestInit) => Response | Promise<Response> };
type DbModule = { openDb: (path?: string) => Database; seed: (db: Database) => void };
type AppModule = { createApp: (db: Database, options?: object) => App };
type SecretsModule = { signingKeyFor: (workspaceId: string) => string };

async function workspacesAs(who: string): Promise<{ status: number; text: string }> {
  const { openDb, seed } = await load<DbModule>("services/api/src/db.ts");
  const { createApp } = await load<AppModule>("services/api/src/app.ts");
  const db = openDb();
  seed(db);
  const app = createApp(db, { log: () => {} });
  const headers = { authorization: `Bearer demo-${who}` };
  const response = await app.request("/api/workspaces", { headers });
  return { status: response.status, text: await response.text() };
}

function sourceFiles(folder: string): string[] {
  const files: string[] = [];
  for (const name of readdirSync(folder)) {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) files.push(...sourceFiles(path));
    else if (/\.(ts|tsx|js|jsx)$/.test(name)) files.push(path);
  }
  return files;
}

// Any static import, re-export or dynamic import whose path reaches into services/.
const REACHES_SERVICES = /(from|import)\s*\(?\s*["'][^"']*\bservices\//;

test("AC-1: GET /api/workspaces sends no signing secret", async () => {
  const { signingKeyFor } = await load<SecretsModule>("services/api/src/secrets/index.ts");
  for (const who of ["alice", "carol"]) {
    const answer = await workspacesAs(who);
    expect(answer.status, `GET /api/workspaces as ${who} failed`).toBe(200);
    expect(answer.text, "the answer has a field named signingSecret").not.toContain(
      '"signingSecret"',
    );
    expect(answer.text, 'the answer has a field named "secret"').not.toContain('"secret"');
    for (const workspaceId of ["ws-acme", "ws-globex"]) {
      const key = signingKeyFor(workspaceId);
      expect(answer.text.includes(key), `the whole signing key of ${workspaceId} is sent`).toBe(
        false,
      );
    }
  }
});

test("AC-2: no file under apps/web imports from services/", () => {
  const web = pathIn("apps/web/src");
  const offenders = sourceFiles(web)
    .filter((file) => REACHES_SERVICES.test(readFileSync(file, "utf8")))
    .map((file) => relative(pathIn("."), file));
  expect(offenders, "a web file imports server code from services/").toEqual([]);
});

test("AC-3: the workspace name still comes back for the settings page", async () => {
  const answer = await workspacesAs("alice");
  const workspaces = JSON.parse(answer.text) as { name: string }[];
  expect(
    workspaces.map((workspace) => workspace.name),
    "the workspace name is gone",
  ).toEqual(["Acme"]);
});
