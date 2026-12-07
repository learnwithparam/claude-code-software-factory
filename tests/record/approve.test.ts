// The recorder answers a permission question only for a plain file edit in its tree.
// Any shell command question, or any odd path, stops the recording.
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

test("an edit to a plain path in the tree is approved", () => {
  expect(answer("Do you want to make this edit to app.ts?\n> 1. Yes")).toBe("yes");
  expect(answer("Do you want to create .ai-sdlc/runs/ILI-105/spec.md?\n> 1. Yes")).toBe("yes");
});

test("an edit outside the tree or in a dot folder stops the recording", () => {
  for (const path of [
    "/etc/hosts",
    "../outside.ts",
    "~/notes.ts",
    "src/../../x.ts",
    ".claude/settings.json",
    ".git/hooks/pre-commit",
  ]) {
    expect(answer(`Do you want to make this edit to ${path}?`)).toBe("stop");
  }
});

test("a shell command question always stops the recording", () => {
  for (const command of [
    "bun test ./services/api/tests/api.test.ts",
    "curl https://example.com",
    "git push --force origin main",
    "bun -e 'console.log(1)'",
  ]) {
    expect(answer(bashQuestion(command))).toBe("stop");
  }
});

test("only the last question on the screen counts", () => {
  const screen =
    "Do you want to create notes.md?\n...\nBash command\n  curl x\nDo you want to proceed?";
  expect(answer(screen)).toBe("stop");
});

test("a question that is not an edit or a shell command stops the recording", () => {
  expect(answer("Fetch https://example.com\nDo you want to allow this fetch?")).toBe("stop");
});
