// Which checkpoint is this tree at? The newest checkpoint/NN-* tag reachable from HEAD.
// Every script that acts per checkpoint asks this one function, so there is one answer.
import { ROOT } from "./structure";

export function currentCheckpoint(root = ROOT): string {
  const describe = Bun.spawnSync(
    ["git", "describe", "--tags", "--match", "checkpoint/*", "--abbrev=0", "HEAD"],
    { cwd: root, stdout: "pipe", stderr: "pipe" },
  );
  const tag = describe.stdout.toString().trim();
  const number = tag.match(/^checkpoint\/(\d\d)-/)?.[1];
  if (describe.exitCode !== 0 || !number) {
    throw new Error("no checkpoint tag here: fetch the checkpoint tags with git fetch --tags");
  }
  return number;
}
