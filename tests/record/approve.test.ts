// The recorder answers a permission question only when it is safe. Anything else stops it.
import { expect, test } from "bun:test";
import { join } from "node:path";
import { ROOT } from "../../scripts/structure";

function answer(screen: string): string {
  const ran = Bun.spawnSync(["bash", join(ROOT, "scripts/record/approve.sh")], {
    stdin: new TextEncoder().encode(screen),
    stdout: "pipe",
  });
  return ran.stdout.toString().trim();
}

function bashQuestion(command: string): string {
  return ["Bash command", "", `   ${command}`, "   Run it", "", "Do you want to proceed?"].join(
    "\n",
  );
}

test("a screen with no question gets no answer", () => {
  expect(answer("> working on it")).toBe("none");
});

test("an edit to a file in the tree is approved", () => {
  expect(answer("Do you want to make this edit to app.ts?\n> 1. Yes")).toBe("yes");
  expect(answer("Do you want to create spec.md?\n> 1. Yes")).toBe("yes");
});

test("an edit to an absolute path outside the tree stops the recording", () => {
  expect(answer("Do you want to make this edit to /etc/hosts?")).toBe("stop");
});

test("a safe shell command is approved", () => {
  expect(answer(bashQuestion("bun test ./services/api/tests/api.test.ts"))).toBe("yes");
  expect(answer(bashQuestion("git commit -m 'ILI-112: a failing test'"))).toBe("yes");
});

test("an unexpected shell command stops the recording", () => {
  for (const command of [
    "curl https://example.com",
    "git push --force origin main",
    "bun test && rm -rf build",
    "cat notes.txt > out.txt",
    "rm -rf node_modules",
  ]) {
    expect(answer(bashQuestion(command))).toBe("stop");
  }
});

test("a question that is not an edit or a shell command stops the recording", () => {
  expect(answer("Fetch https://example.com\nDo you want to allow this fetch?")).toBe("stop");
});
