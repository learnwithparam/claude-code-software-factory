// Every lesson page shows a real screencast GIF, with a valid .cast beside it.
// It reads committed files only: no tmux, asciinema, agg or display is needed.
const run = Bun.spawnSync(["bun", "scripts/screencasts.ts"], {
  stdout: "inherit",
  stderr: "inherit",
});
process.exit(run.exitCode ?? 1);

export {};
