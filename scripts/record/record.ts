// bun run record <name>: records docs/recordings/scenes/<name>.sh as a screencast.
// It makes a throwaway tree at the scene's checkpoint tag, so the screen shows that lesson,
// drives a real terminal there, and writes docs/recordings/<name>.cast and <name>.gif.
// This is a tool for the people who make the course. It is never part of bun run check.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { plainOutput, readCast } from "../screencasts";
import { findSecret } from "../secret-shapes";
import { ROOT } from "../structure";

const RECORDINGS = join(ROOT, "docs", "recordings");
// A skipped part plays in this many seconds.
const SKIPPED_SECONDS = 1;

const TOOLS: { name: string; mac: string; linux: string }[] = [
  { name: "git", mac: "brew install git", linux: "sudo apt install git" },
  { name: "tmux", mac: "brew install tmux", linux: "sudo apt install tmux" },
  {
    name: "asciinema",
    mac: "brew install asciinema",
    linux: "cargo install --locked asciinema (version 3 or newer)",
  },
  {
    name: "agg",
    mac: "brew install agg",
    linux: "cargo install --git https://github.com/asciinema/agg",
  },
];

function missingTools(): string[] {
  const missing = TOOLS.filter((tool) => Bun.which(tool.name) === null);
  const lines = missing.map((tool) => `  ${tool.name}: macOS ${tool.mac}; Linux ${tool.linux}`);
  const asciinema = Bun.spawnSync(["asciinema", "--version"], { stdout: "pipe", stderr: "pipe" });
  const version = asciinema.stdout.toString().match(/(\d+)\./)?.[1];
  if (Bun.which("asciinema") && Number(version) < 3) {
    lines.push("  asciinema 3 or newer: cargo install --locked asciinema");
  }
  return lines;
}

// Runs one command. A quiet one shows its output only when it fails.
function step(command: string[], folder = ROOT, quiet = false): void {
  const output = quiet ? "pipe" : "inherit";
  const result = Bun.spawnSync(command, { cwd: folder, stdout: output, stderr: output });
  if (result.exitCode === 0) return;
  if (quiet) console.log(`${result.stdout?.toString() ?? ""}${result.stderr?.toString() ?? ""}`);
  throw new Error(`${command.join(" ")} failed`);
}

type Mark = { time: number; label: string };

function readMarks(path: string): Mark[] {
  const lines = readFileSync(path, "utf8").split("\n").filter(Boolean);
  const marks = lines.map((line) => {
    const [time = "0", label = ""] = line.split("\t");
    return { time: Number(time), label };
  });
  const start = marks[0]?.time ?? 0;
  return marks.map((mark) => ({ ...mark, time: mark.time - start }));
}

// Moves one moment of the raw recording onto the trimmed timeline.
function retime(time: number, opening: number, skips: [number, number][]): number {
  let shifted = Math.max(0, time - opening);
  for (const [from, to] of skips) {
    const start = from - opening;
    const length = to - from;
    if (time >= to) shifted -= length - SKIPPED_SECONDS;
    else if (time > from) shifted = start + ((time - from) / length) * SKIPPED_SECONDS;
  }
  return Math.round(Math.max(0, shifted) * 1000) / 1000;
}

// The raw cast starts when tmux starts. The saved one starts at the opening frame and ends at
// the scene's last frame. It drops the header's command and environment, and plays each
// skipped part in about a second.
function trim(rawPath: string, marksPath: string, title: string): string {
  const cast = readCast(readFileSync(rawPath, "utf8"));
  const marks = readMarks(marksPath);
  const opening = marks.find((mark) => mark.label === "opening")?.time ?? 0;
  const froms = marks.filter((mark) => mark.label === ">>").map((mark) => mark.time);
  const tos = marks.filter((mark) => mark.label === "<<").map((mark) => mark.time);
  const skips = froms.map((from, index): [number, number] => [from, tos[index] ?? from]);
  const end = marks.find((mark) => mark.label === "end")?.time ?? Number.POSITIVE_INFINITY;
  const header = { version: 2, width: cast.columns, height: cast.rows, title };
  const kept = cast.events.filter((event) => event.time <= end);
  const events = kept.map((event) => [retime(event.time, opening, skips), event.code, event.data]);
  const lines = [header, ...events].map((line) => JSON.stringify(line));
  return `${lines.join("\n")}\n`;
}

function sceneValue(scene: string, key: string): string | undefined {
  return scene.match(new RegExp(`^${key}=["']?([^"'\\n]+)["']?$`, "m"))?.[1];
}

function record(name: string): void {
  const sceneFile = join(RECORDINGS, "scenes", `${name}.sh`);
  if (!existsSync(sceneFile)) throw new Error(`no scene at docs/recordings/scenes/${name}.sh`);
  const scene = readFileSync(sceneFile, "utf8");
  const tag = sceneValue(scene, "TAG");
  if (!tag) throw new Error("the scene sets no TAG=checkpoint/<NN-name>");
  const scratch = mkdtempSync(join(tmpdir(), "casts-"));
  // The folder has the repo's name, so the screen shows what a learner sees.
  const tree = join(scratch, "claude-code-software-factory");
  try {
    step(["git", "worktree", "add", "--detach", tree, tag]);
    step(["bun", "install", "--frozen-lockfile"], tree, true);
    const rawPath = join(scratch, "raw.cast");
    const marksPath = join(scratch, "marks.tsv");
    const driver = join(ROOT, "scripts", "record", "record.sh");
    step(["bash", driver, sceneFile, tree, rawPath, marksPath]);
    const trimmed = trim(rawPath, marksPath, sceneValue(scene, "TITLE") ?? name);
    const secret = findSecret(plainOutput(readCast(trimmed)));
    if (secret) throw new Error(`the recording shows ${secret}. Change the scene and record again`);
    mkdirSync(RECORDINGS, { recursive: true });
    const castPath = join(RECORDINGS, `${name}.cast`);
    writeFileSync(castPath, trimmed);
    const gifPath = join(RECORDINGS, `${name}.gif`);
    const look = ["--theme", "github-dark", "--font-size", "20", "--fps-cap", "12"];
    const timing = ["--idle-time-limit", "2", "--last-frame-duration", "6"];
    step(["agg", ...look, ...timing, castPath, gifPath], ROOT, true);
    console.log(`record: wrote docs/recordings/${name}.cast and ${name}.gif`);
  } finally {
    Bun.spawnSync(["git", "worktree", "remove", "--force", tree], { cwd: ROOT });
    rmSync(scratch, { recursive: true, force: true });
  }
}

const name = process.argv[2];
if (!name) {
  console.log("usage: bun run record <name>   (scene in docs/recordings/scenes/<name>.sh)");
  process.exit(1);
}
const missing = missingTools();
if (missing.length > 0) {
  console.log("record: install these tools first:");
  console.log(missing.join("\n"));
  process.exit(1);
}
try {
  record(name);
} catch (error) {
  console.log(`record: ${(error as Error).message}`);
  process.exit(1);
}
