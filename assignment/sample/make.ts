// bun assignment/sample/make.ts: builds a sample repo that passes assignment/check.ts.
// It is a real git repo in a temp folder. The real runner drives the real state machine and a
// real verify script; only the agent stages are a scripted stand in, so no model is called.
// Prints the folder so you can run: bun assignment/check.ts <that folder>
import { git } from "../../factory/git";
import { runTicket } from "../../factory/run";
import { makeRepo, options, scriptedExecutor } from "../../factory/tests/fixture";

export async function makeSample(): Promise<string> {
  const root = makeRepo();
  const executor = scriptedExecutor({ builds: ["not yet", "ready"] });
  const end = await runTicket({ ...options(root, executor), approve: ["plan-approval"] });
  if (end.state?.state !== "draft_pr") throw new Error(`sample run did not finish: ${end.line}`);
  git(root, "add", "-f", ".ai-sdlc/runs");
  git(root, "commit", "-q", "-m", "Save the factory run folder");
  return root;
}

if (import.meta.main) console.log(await makeSample());
