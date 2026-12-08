// bun run shots: take the pictures in docs/images from the real app.
// It is a tool for whoever keeps the course, not a step of bun run check.
// It builds the board, starts the real api on a free port, and drives a headless browser.
// Every picture comes from a scratch copy of the start tree, where the planted faults still live.
// The inbox and saved views pictures add the reference patches, which are cut against that tree.
// SHOTS_PORT picks the api port. Without it, the system picks a free one.
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Browser, chromium, type Page } from "@playwright/test";
import { createBoard } from "../factory/board";
import { buildDemoRoot, DEMO_RUNS } from "../factory/board-demo";
import { ROOT } from "./structure";
import { exportTree } from "./tree-copy";
import { BOARD_STEPS } from "./walkthrough-steps";

const IMAGES = join(ROOT, "docs", "images");
const START = "checkpoint/00-start";
const WIDE = { width: 1440, height: 900 };
const NARROW = { width: 375, height: 812 };
// Flags that let Chromium start on a Linux box or in a container with no display.
const LAUNCH_FLAGS = ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"];

type Issue = { id: string; key: string; assigneeId: string | null; version: number };

type SearchHit = { key: string; workspaceId: string; title: string };

type Running = { baseURL: string; stop: () => void };

function freePort(): Promise<number> {
  return new Promise((done, failed) => {
    const server = createServer();
    server.on("error", failed);
    server.listen(0, () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close(() => done(port));
    });
  });
}

function mustRun(command: string[], cwd: string): void {
  const result = Bun.spawnSync(command, { cwd, stdout: "pipe", stderr: "pipe" });
  if (result.exitCode === 0) return;
  const output = `${result.stdout.toString()}${result.stderr.toString()}`.trim();
  throw new Error(`${command.join(" ")} failed in ${cwd}:\n${output}`);
}

async function waitForHealth(baseURL: string): Promise<void> {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    const healthy = await fetch(`${baseURL}/api/health`, { signal: AbortSignal.timeout(2_000) })
      .then((response) => response.ok)
      .catch(() => false);
    if (healthy) return;
    await Bun.sleep(200);
  }
  throw new Error(`the api at ${baseURL} never said it was healthy`);
}

// Builds the board in one tree and starts that tree's api on a fresh seeded database.
async function startApp(tree: string, port: number): Promise<Running> {
  mustRun(["bun", "run", "--cwd", "apps/web", "build"], tree);
  const folder = mkdtempSync(join(tmpdir(), "ilinear-shots-"));
  const server = Bun.spawn(["bun", "services/api/src/server.ts"], {
    cwd: tree,
    stdout: "ignore",
    stderr: "inherit",
    env: { ...process.env, PORT: String(port), ILINEAR_DB: join(folder, "ilinear.sqlite") },
  });
  const baseURL = `http://127.0.0.1:${port}`;
  await waitForHealth(baseURL);
  const stop = () => {
    server.kill();
    rmSync(folder, { recursive: true, force: true });
  };
  return { baseURL, stop };
}

async function signInAs(page: Page, baseURL: string, name: string): Promise<void> {
  await page.goto(`${baseURL}/#/sign-in`);
  await page.getByRole("button", { name: new RegExp(`^${name}\\b`) }).click();
  await page.getByRole("heading", { level: 1, name: "Board" }).waitFor();
}

type Clip = { x: number; y: number; width: number; height: number };

async function save(page: Page, name: string, clip?: Clip): Promise<void> {
  const path = join(IMAGES, name);
  await page.screenshot({ path, clip });
  console.log(`shots: wrote docs/images/${name}`);
}

async function callApi(baseURL: string, token: string, path: string, init: RequestInit = {}) {
  const headers = { authorization: `Bearer ${token}`, "content-type": "application/json" };
  const signal = AbortSignal.timeout(10_000);
  const response = await fetch(`${baseURL}/api${path}`, { ...init, headers, signal });
  if (!response.ok) throw new Error(`${init.method ?? "GET"} ${path} gave ${response.status}`);
  return { status: response.status, body: (await response.json()) as unknown };
}

function escapeHtml(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

type Reply = { request: string; who: string; status: number; body: unknown; mark: RegExp };

// Draws one real api reply as a page, with the lines that matter marked in red.
async function showReply(page: Page, reply: Reply): Promise<void> {
  const lines = JSON.stringify(reply.body, null, 2).split("\n");
  const drawn = lines.map((line) => {
    const marked = reply.mark.test(line);
    return `<span class="${marked ? "mark" : ""}">${escapeHtml(line)}</span>`;
  });
  const style = `
    body { margin: 0; font-family: system-ui, sans-serif; background: #f6f6f4; color: #1d1d1b; }
    header { background: #1d1d1b; color: #fff; padding: 16px 24px; font-size: 18px; }
    header b { color: #9fe3a1; margin-right: 12px; }
    header span { color: #bbb; margin-left: 16px; }
    pre { margin: 24px; padding: 20px; background: #fff; border: 1px solid #ddd;
      border-radius: 8px; font-size: 17px; line-height: 1.5; }
    pre span { display: block; padding: 0 8px; }
    pre span.mark { background: #ffe1db; color: #8a1c00; font-weight: 600; }`;
  const head = `<b>${reply.status}</b>${escapeHtml(reply.request)}<span>${reply.who}</span>`;
  const body = `<pre>${drawn.join("")}</pre>`;
  await page.setContent(`<!doctype html><style>${style}</style><header>${head}</header>${body}`);
}

async function boardShots(browser: Browser, baseURL: string): Promise<void> {
  const wide = await browser.newPage({ viewport: WIDE });
  await signInAs(wide, baseURL, "Alice");
  await wide.locator('[data-issue-key="ACME-1"]').waitFor();
  await save(wide, "board-1440.png");
  await wide.close();

  const narrow = await browser.newPage({ viewport: NARROW, isMobile: true });
  await signInAs(narrow, baseURL, "Alice");
  await narrow.locator('[data-issue-key="ACME-1"]').waitFor();
  await save(narrow, "board-375.png");
  await narrow.close();
}

async function issueShot(browser: Browser, baseURL: string): Promise<void> {
  // Seed the comments through the api, the way a member would add them.
  const issues = await callApi(baseURL, "demo-alice", "/issues");
  const list = (Array.isArray(issues.body) ? issues.body : []) as Issue[];
  const target = list.find((issue) => issue.key === "ACME-3");
  if (!target) throw new Error("the seed has no ACME-3");
  const issueId = target.id;
  const comments = [
    ["demo-bob", "I see it too. The board is slow when the list is long."],
    ["demo-alice", "Thanks Bob. Let us load the list one page at a time."],
  ];
  for (const [token, words] of comments) {
    const body = JSON.stringify({ body: words });
    await callApi(baseURL, token, `/issues/${issueId}/comments`, { method: "POST", body });
  }
  const page = await browser.newPage({ viewport: WIDE });
  await signInAs(page, baseURL, "Alice");
  await page.locator('[data-issue-key="ACME-3"]').click();
  await page.locator(".comment-body", { hasText: "Thanks Bob" }).waitFor();
  await save(page, "issue-with-comments.png");
  await page.close();
}

// ILI-101: the board loads /api/workspaces, and the reply carries the signing secret.
async function leakedSecretShot(browser: Browser, baseURL: string): Promise<void> {
  const page = await browser.newPage({ viewport: WIDE });
  const replied = page.waitForResponse((response) => response.url().endsWith("/api/workspaces"));
  await signInAs(page, baseURL, "Alice");
  const response = await replied;
  await showReply(page, {
    request: "GET /api/workspaces",
    who: "the reply the board got for Alice",
    status: response.status(),
    body: await response.json(),
    mark: /signingSecret/,
  });
  await save(page, "fault-ili-101-secret.png");
  await page.close();
}

// ILI-106: Gina is a guest, yet the api saves her change to an issue.
async function guestEditShot(browser: Browser, baseURL: string): Promise<void> {
  const page = await browser.newPage({ viewport: WIDE });
  await signInAs(page, baseURL, "Gina");
  await page.locator('[data-issue-key="ACME-4"]').click();
  const priority = page.getByLabel("Priority");
  const before = await priority.inputValue();
  await priority.selectOption(before === "urgent" ? "low" : "urgent");
  await page.getByRole("status").getByText("Saved.").waitFor();
  await save(page, "fault-ili-106-guest-edit.png");
  await page.close();
}

// ILI-121: Alice is in Acme, yet search hands her Globex issues.
async function searchLeakShot(browser: Browser, baseURL: string): Promise<void> {
  const reply = await callApi(baseURL, "demo-alice", "/search?q=sign");
  const hits = (Array.isArray(reply.body) ? reply.body : []) as SearchHit[];
  // Each hit has many fields. Only three matter here, so the picture keeps those.
  const short = hits.map(({ key, workspaceId, title }) => ({ key, workspaceId, title }));
  const page = await browser.newPage({ viewport: WIDE });
  await showReply(page, {
    request: "GET /api/search?q=sign",
    who: "signed in as Alice, who is in Acme (key, workspace and title of each hit)",
    status: reply.status,
    body: short,
    mark: /ws-globex/,
  });
  await save(page, "fault-ili-121-search.png");
  await page.close();
}

// ILI-105, from a scratch copy with its reference patch applied.
async function inboxShot(browser: Browser, baseURL: string): Promise<void> {
  const issues = await callApi(baseURL, "demo-alice", "/issues");
  const list = (Array.isArray(issues.body) ? issues.body : []) as Issue[];
  const target = list.find((issue) => issue.assigneeId !== "bob");
  if (!target) throw new Error("the seed has no issue that Bob is not assigned to");
  const path = `/issues/${target.id}`;
  const change = JSON.stringify({ assigneeId: "bob", version: target.version });
  await callApi(baseURL, "demo-alice", path, { method: "PATCH", body: change });
  const mention = JSON.stringify({ body: "@bob can you check the CSV columns?" });
  await callApi(baseURL, "demo-alice", `${path}/comments`, { method: "POST", body: mention });
  const inbox = await callApi(baseURL, "demo-bob", "/inbox");
  const page = await browser.newPage({ viewport: WIDE });
  await showReply(page, {
    request: "GET /api/inbox",
    who: "Bob's inbox, after the ILI-105 reference patch",
    status: inbox.status,
    body: inbox.body,
    mark: /"kind"/,
  });
  await save(page, "after-ili-105-inbox.png");
  await page.close();
}

// ILI-115, from a scratch copy with its reference patch applied.
async function viewsShot(browser: Browser, baseURL: string): Promise<void> {
  const page = await browser.newPage({ viewport: WIDE });

  const urgent = { field: "priority", op: "eq", value: "urgent" };
  const bug = { field: "labels", op: "contains", value: "bug" };
  const view = { name: "Urgent bugs", filter: { and: [urgent, bug] } };
  const created = await callApi(baseURL, "demo-alice", "/views", {
    method: "POST",
    body: JSON.stringify(view),
  });
  const views = await callApi(baseURL, "demo-alice", "/views");
  await showReply(page, {
    request: "POST /api/views, then GET /api/views",
    who: `Alice's saved views (the POST gave ${created.status}), after the ILI-115 reference patch`,
    status: views.status,
    body: views.body,
    mark: /"name"/,
  });
  await save(page, "after-ili-115-views.png");
  await page.close();
}

type Shot = (browser: Browser, baseURL: string) => Promise<void>;

// The reference patches touch the same files, so each one gets its own scratch copy.
async function treeShots(browser: Browser, port: number, ticket: string | null, shot: Shot) {
  const scratch = mkdtempSync(join(tmpdir(), `ilinear-${ticket ?? "start"}-`));
  try {
    exportTree(START, scratch);
    if (ticket) {
      const patch = join(ROOT, "finished", "reference", `${ticket}.patch`);
      mustRun(["git", "apply", patch], scratch);
    }
    const patched = await startApp(scratch, port);
    try {
      await shot(browser, patched.baseURL);
    } finally {
      patched.stop();
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

// The factory board at each step of the recorded ILI-107 run, drawn from that run's history.
// The walkthrough steps show ILI-107 alone on the board. The plan step opens its run page,
// signed in, so the Approve plan button shows. The last picture is the board with every demo run.
async function factoryBoardShots(browser: Browser): Promise<void> {
  const page = await browser.newPage({ viewport: WIDE });
  for (const { step, image } of BOARD_STEPS) {
    const last = step.next === undefined;
    const root = mkdtempSync(join(tmpdir(), "factory-board-"));
    buildDemoRoot(root, last ? DEMO_RUNS : [{ recording: "ILI-107", step }]);
    const token = "shots";
    const board = createBoard(root, { token, approver: "Sam Rivera" });
    const server = Bun.serve({ port: 0, fetch: board.fetch });
    const base = `http://127.0.0.1:${server.port}`;
    try {
      await page.goto(`${base}/signin?token=${token}`);
      if (step.gate) {
        await page.goto(`${base}/runs/ILI-107?tab=spec`);
        await page.getByRole("button", { name: "Approve plan" }).waitFor();
      } else {
        await page.locator(".card", { hasText: "ILI-107" }).waitFor();
      }
      // A board picture keeps the columns, not the empty page below them.
      const clip = step.gate ? undefined : { x: 0, y: 0, width: WIDE.width, height: 420 };
      await save(page, image, clip);
    } finally {
      server.stop(true);
      rmSync(root, { recursive: true, force: true });
    }
  }
  await page.close();
}

async function main(): Promise<void> {
  mkdirSync(IMAGES, { recursive: true });
  const port = Number(process.env.SHOTS_PORT ?? (await freePort()));
  const browser = await chromium.launch({ headless: true, args: LAUNCH_FLAGS });
  try {
    await treeShots(browser, port, null, async (shotBrowser, baseURL) => {
      await boardShots(shotBrowser, baseURL);
      await issueShot(shotBrowser, baseURL);
      await leakedSecretShot(shotBrowser, baseURL);
      await guestEditShot(shotBrowser, baseURL);
      await searchLeakShot(shotBrowser, baseURL);
    });
    await treeShots(browser, port, "ILI-105", inboxShot);
    await treeShots(browser, port, "ILI-115", viewsShot);
    await factoryBoardShots(browser);
  } finally {
    await browser.close();
  }
}

await main();
