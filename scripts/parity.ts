// bun scripts/parity.ts <filter|canonical|velocity|all> [--count 1000] [--seed 42] [--root dir]
// Runs the TypeScript source of truth and the Rust engine on the same seeded random inputs and
// compares what they print, byte for byte. Prints PARITY <command> <same>/<count> and, on the
// first mismatch, the input and both outputs in full. Exits 0 only when every output matches.
// "all" runs every command the built engine supports (none is a pass: nothing to compare yet).
import { resolve } from "node:path";
import { buildEngine, runEngine, supportedCommands } from "./parity/engine.ts";
import { Random } from "./parity/random.ts";
import { COMMANDS, type Command, loadTruth } from "./parity/truth.ts";
import { ROOT } from "./structure.ts";

type Options = { count: number; seed: number; root: string };
type Outcome = { same: number; firstMismatch?: string };

function flag(name: string, fallback: string): string {
  const position = process.argv.indexOf(`--${name}`);
  return position > 0 ? (process.argv[position + 1] ?? fallback) : fallback;
}

function describeMismatch(index: number, document: string, expected: string, got: string): string {
  return [
    `first mismatch at query ${index}`,
    `input: ${document}`,
    `typescript: ${expected}`,
    `rust:       ${got}`,
  ].join("\n");
}

async function compare(command: Command, binary: string, options: Options): Promise<Outcome> {
  if (!supportedCommands(binary).includes(command)) {
    return { same: 0, firstMismatch: `rust engine has no \`${command}\` command yet` };
  }
  const truth = await loadTruth(command, options.root);
  const random = new Random(options.seed);
  let same = 0;
  let firstMismatch: string | undefined;
  for (let index = 0; index < options.count; index++) {
    // Both sides read the same JSON text, so what Rust parses is what TypeScript is given.
    const document = JSON.stringify(truth.makeInput(random));
    const expected = truth.expected(JSON.parse(document));
    const run = runEngine(binary, command, document);
    // The engine ends its output with one newline (println); nothing else is trimmed.
    const printed = expected.concat("\n");
    if (run.code === 0 && run.stdout === printed) {
      same++;
      continue;
    }
    const got = run.code === 0 ? run.stdout : `exit ${run.code}: ${run.stderr.trim()}`;
    firstMismatch ??= describeMismatch(index, document, expected, got);
  }
  return { same, firstMismatch };
}

async function main(): Promise<number> {
  const asked = process.argv[2] ?? "";
  const options: Options = {
    count: Number(flag("count", "1000")),
    seed: Number(flag("seed", "42")),
    root: resolve(flag("root", ROOT)),
  };
  const known: readonly string[] = COMMANDS;
  if (asked !== "all" && !known.includes(asked)) {
    console.error(`Name a command: ${COMMANDS.join(", ")} or all.`);
    return 2;
  }
  const binary = buildEngine(options.root);
  const commands = asked === "all" ? supportedCommands(binary) : [asked];
  if (commands.length === 0) console.log("PARITY all: the rust engine has no ported commands yet");
  let allSame = true;
  for (const command of commands as Command[]) {
    const outcome = await compare(command, binary, options);
    console.log(`PARITY ${command} ${outcome.same}/${options.count}`);
    if (outcome.firstMismatch) console.log(outcome.firstMismatch);
    allSame &&= outcome.same === options.count;
  }
  return allSame ? 0 : 1;
}

if (import.meta.main) {
  try {
    process.exit(await main());
  } catch (problem) {
    console.error(problem instanceof Error ? problem.message : String(problem));
    process.exit(1);
  }
}
