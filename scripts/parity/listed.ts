// Which commands the Rust engine must list at a checkpoint, and which it must never list.
import { COMMANDS } from "./truth.ts";

// The checkpoint where each command is ported live. Later ports are learner tickets.
export const PORTED_AT: Record<string, string> = { filter: "06" };

// null when the engine's list is right for this checkpoint, else one line that says why not.
export function listedProblem(listed: string[], checkpoint: string): string | null {
  const known: readonly string[] = COMMANDS;
  const unknown = listed.find((command) => !known.includes(command));
  if (unknown) return `the engine lists ${unknown}, which scripts/parity/truth.ts does not know`;
  const missing = Object.entries(PORTED_AT).find(
    ([command, from]) => checkpoint >= from && !listed.includes(command),
  );
  if (missing) return `from checkpoint ${missing[1]} the engine must list ${missing[0]}`;
  return null;
}
