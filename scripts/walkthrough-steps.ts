// The board pictures in docs/walkthrough.md, one per step of the recorded ILI-107 run.
// bun run shots draws them, and tests/docs/walkthrough.test.ts checks the page shows each one.
import type { Step } from "../factory/board";

export const BOARD_STEPS: { step: Step; image: string }[] = [
  { step: { after: "triage", next: "spec" }, image: "factory-step-triage.png" },
  { step: { after: "spec", next: "build", gate: "plan-approval" }, image: "factory-step-plan.png" },
  { step: { after: "build", next: "verify" }, image: "factory-step-build.png" },
  { step: { after: "pr" }, image: "factory-board.png" },
];
