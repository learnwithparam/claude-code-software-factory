// bun run check with a filter that matches no step must fail, never report "all 0 passed".
import { expect, test } from "bun:test";
import { ROOT } from "../../scripts/structure";

test("a filter that matches no step exits 1 and says so", () => {
  const result = Bun.spawnSync([process.execPath, "scripts/check.ts", "nomatch-zzz"], {
    cwd: ROOT,
  });
  expect(result.stdout.toString()).toContain('no step in scripts/checks has "nomatch-zzz"');
  expect(result.exitCode).toBe(1);
});
