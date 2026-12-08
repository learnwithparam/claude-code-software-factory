// The builder sub-agent keeps a build session fast. It arrives with the sub-agents.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../scripts/structure";

// The full bun run check also runs the course's own checks and takes minutes.
// The verify stage runs the gates after the build, so the builder runs only the fast steps.
test("the builder runs lint, typecheck and its own tests, not the whole check", () => {
  const builder = readFileSync(join(ROOT, ".claude/agents/builder.md"), "utf8");
  expect(builder).toContain("`bun run check lint`");
  expect(builder).toContain("`bun run check typecheck`");
  expect(builder).not.toMatch(/Run `bun run check`\./);
});
