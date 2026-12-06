// bun run doctor: is this machine ready for the workshop? One line per check, then a verdict.
// Required checks decide the exit code. Claude Code lines come from claude itself
// (`claude --version` and `claude auth status`); the doctor never reads a credentials file.
// --ci runs only the checks that make sense on a CI runner (no Claude Code, no sign-in).
import { claudeStatus, INSTALL, MIN_CLAUDE_CODE, recentEnough } from "../config/claude-code";

type Line = { ok: boolean; says: string; fix: string };

function newer(have: string, want: string): boolean {
  const haveParts = have.split(".").map(Number);
  const wantParts = want.split(".").map(Number);
  for (let index = 0; index < 3; index++) {
    const havePart = haveParts[index] ?? 0;
    const wantPart = wantParts[index] ?? 0;
    if (havePart !== wantPart) return havePart > wantPart;
  }
  return true;
}

function versionOf(command: string[]): string | null {
  try {
    const result = Bun.spawnSync(command, { stdout: "pipe", stderr: "pipe" });
    if (result.exitCode !== 0) return null;
    return result.stdout.toString().match(/\d+\.\d+(\.\d+)?/)?.[0] ?? null;
  } catch {
    return null;
  }
}

async function canLoad(names: string[]): Promise<boolean> {
  try {
    for (const name of names) await import(name);
    return true;
  } catch {
    return false;
  }
}

const gitVersion = versionOf(["git", "--version"]);
const cargoVersion = versionOf(["cargo", "--version"]);

const required: Line[] = [
  {
    ok: newer(Bun.version, "1.4.0"),
    says: `Bun ${Bun.version}`,
    fix: "install Bun 1.4 or newer from bun.sh",
  },
  {
    ok: gitVersion !== null,
    says: `git ${gitVersion ?? "not found"}`,
    fix: "install git from git-scm.com",
  },
  {
    ok: await canLoad(["hono", "zod"]),
    says: "packages installed",
    fix: "run bun install in this folder",
  },
  {
    ok: process.platform !== "win32",
    says: `platform ${process.platform}`,
    fix: "on Windows, work inside WSL2; hooks and paths assume a Unix shell",
  },
];

// Rust is only for the port tickets. Without it those holdouts say so and the rest still works.
const optional: Line[] = [
  {
    ok: cargoVersion !== null,
    says: `Rust cargo ${cargoVersion ?? "not found"}`,
    fix: "install Rust from rustup.rs for the port tickets",
  },
];

if (!process.argv.includes("--ci")) {
  const claude = claudeStatus();
  required.push({
    ok: claude.installed && recentEnough(claude.version),
    says: claude.installed
      ? `Claude Code ${claude.version ?? "(version unknown)"}`
      : "Claude Code not found",
    fix: claude.installed
      ? `run claude update (tested on ${MIN_CLAUDE_CODE} and newer)`
      : `install it: ${INSTALL}`,
  });
  required.push({
    ok: claude.signedIn === true,
    says: claude.signedIn ? "Claude Code signed in" : "Claude Code not signed in",
    fix: "run claude, then type /login and sign in with your Claude account",
  });
}

for (const line of required) {
  if (line.ok) console.log(`  ok    ${line.says}`);
  else console.log(`  FAIL  ${line.says}\n        Try next: ${line.fix}`);
}
for (const line of optional) {
  if (line.ok) console.log(`  ok    ${line.says}`);
  else console.log(`  --    ${line.says}  (${line.fix})`);
}

// A key in the environment wins over your plan for every headless run. Warn, never fail:
// some people come with a key on purpose.
if (process.env.ANTHROPIC_API_KEY && !process.argv.includes("--ci")) {
  console.log("  warn  ANTHROPIC_API_KEY is set. Headless runs will bill this key, not your plan.");
  console.log("        Unset it to use your plan.");
}

const passing = required.filter((line) => line.ok).length;
const counted = `${passing} of ${required.length} required checks pass`;
if (passing < required.length) {
  console.log(`doctor: not ready, ${counted}. Fix the FAIL lines and run it again.`);
  process.exit(1);
}
console.log(`doctor: ready, ${counted}.`);
