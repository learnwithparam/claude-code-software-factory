// The TypeScript side of parity: the source of truth for each command, loaded from a tree.
import { join } from "node:path";
import type { Filter, Issue } from "../../packages/schema/src/index.ts";
import { canonicalCase, filterCase, velocityCase } from "./cases.ts";
import type { Random } from "./random.ts";

type CycleDone = { id: string; endsAt: string; pointsDone: number };

type FilterModule = { matching: (filter: Filter, issues: Issue[]) => string[] };
type CanonicalModule = {
  canonicalize: (value: unknown) => string;
  sign: (payload: unknown, key: string) => string;
};
type VelocityModule = { velocity: (cycles: CycleDone[], now: string) => number };

// One command: how to make an input, and what the TypeScript code prints for it.
export type Truth = {
  makeInput: (random: Random) => unknown;
  expected: (input: unknown) => string;
};

export const COMMANDS = ["filter", "canonical", "velocity"] as const;
export type Command = (typeof COMMANDS)[number];

export async function loadTruth(command: Command, root: string): Promise<Truth> {
  if (command === "filter") {
    const code: FilterModule = await import(join(root, "packages/filter/src/index.ts"));
    return {
      makeInput: filterCase,
      expected: (input) => {
        const { filter, issues } = input as ReturnType<typeof filterCase>;
        return JSON.stringify({ ids: code.matching(filter, issues) });
      },
    };
  }
  if (command === "canonical") {
    const code: CanonicalModule = await import(
      join(root, "services/api/src/webhooks/canonical.ts")
    );
    return {
      makeInput: canonicalCase,
      expected: (input) => {
        const { payload, key } = input as ReturnType<typeof canonicalCase>;
        return JSON.stringify({
          canonical: code.canonicalize(payload),
          signature: code.sign(payload, key),
        });
      },
    };
  }
  const code: VelocityModule = await import(join(root, "services/api/src/cycles/velocity.ts"));
  return {
    makeInput: velocityCase,
    expected: (input) => {
      const { cycles, now } = input as ReturnType<typeof velocityCase>;
      return JSON.stringify({ velocity: code.velocity(cycles, now) });
    },
  };
}
