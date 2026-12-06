// bun run check-spec <spec file> [ticket file]
// Prints every problem checkSpec finds and exits 1, or prints "check-spec: ok" and exits 0.
// With no ticket file, the ticket id comes from the run folder: .ai-sdlc/runs/ILI-105/spec.md
// is checked against backlog/ILI-105.md.
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { loadTicket, parseTicket, type Ticket } from "./config";
import type { Parsed } from "./schema";
import { checkSpec } from "./spec";

function ticketFor(specFile: string, ticketFile: string | undefined, root: string): Parsed<Ticket> {
  if (ticketFile) {
    if (!existsSync(ticketFile)) return { ok: false, why: `no ${ticketFile}` };
    return { ok: true, value: parseTicket(readFileSync(ticketFile, "utf8")) };
  }
  const id = basename(dirname(resolve(specFile)));
  if (!/^[A-Z]+-\d+$/.test(id)) {
    const why = `no ticket file given, and the folder name "${id}" is not a ticket id`;
    return { ok: false, why };
  }
  return loadTicket(root, id);
}

// Every problem with one spec file, or the reason it could not be checked.
export function checkSpecFile(
  specFile: string,
  ticketFile: string | undefined,
  root: string,
): string[] {
  if (!existsSync(specFile)) return [`no ${specFile}`];
  const ticket = ticketFor(specFile, ticketFile, root);
  if (!ticket.ok) return [ticket.why];
  return checkSpec(readFileSync(specFile, "utf8"), ticket.value.acs);
}

if (import.meta.main) {
  const [specFile, ticketFile] = process.argv.slice(2);
  if (!specFile) {
    console.error(
      "Give a spec file, for example: bun run check-spec .ai-sdlc/runs/ILI-105/spec.md",
    );
    process.exit(2);
  }
  const problems = checkSpecFile(specFile, ticketFile, process.cwd());
  for (const problem of problems) console.log(problem);
  if (problems.length > 0) process.exit(1);
  console.log("check-spec: ok");
}
