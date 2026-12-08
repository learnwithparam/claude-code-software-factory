// Every api route a hidden test calls is served by the app or named in its ticket.
const run = Bun.spawnSync(["bun", "scripts/ticket-routes.ts"], {
  stdout: "inherit",
  stderr: "inherit",
  env: { ...process.env, CI: "1" },
});
process.exit(run.exitCode ?? 1);

export {};
