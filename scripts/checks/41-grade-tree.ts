// This tree against the rules of every checkpoint up to the one it is checkpoint.
// A file deleted after its lesson, or a fix undone, shows up here as a FAIL line.
// Planted defects are skipped once the lesson that fixes them is behind this tree.
import { currentCheckpoint } from "../checkpoint";
import { ROOT } from "../structure";
import { checkNumbers, verify } from "../verify";

const checkpoint = currentCheckpoint(ROOT);
const failures: string[] = [];
for (const number of checkNumbers().filter((number) => number <= checkpoint)) {
  const result = await verify(number, ROOT, false, checkpoint);
  for (const says of result.failed) failures.push(`${number}: ${says}`);
}
if (failures.length > 0) {
  console.log(`grade tree at checkpoint ${checkpoint}: ${failures.length} rules fail`);
  for (const line of failures) console.log(`  FAIL  ${line}`);
  process.exit(1);
}
console.log(`grade tree at checkpoint ${checkpoint}: every rule holds`);
