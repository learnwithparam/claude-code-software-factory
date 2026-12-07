// This tree against the rules of every checkpoint up to the one it is at.
// A file deleted after its lesson, or a fix undone, shows up here as a FAIL line.
// Planted defects are skipped once the lesson that fixes them is behind this tree.
import { currentCheckpoint } from "../checkpoint";
import { ROOT } from "../structure";
import { checkNumbers, verify } from "../verify";

const at = currentCheckpoint(ROOT);
const failures: string[] = [];
for (const number of checkNumbers().filter((number) => number <= at)) {
  const result = await verify(number, ROOT, false, at);
  for (const says of result.failed) failures.push(`${number}: ${says}`);
}
if (failures.length > 0) {
  console.log(`grade tree at checkpoint ${at}: ${failures.length} rules fail`);
  for (const line of failures) console.log(`  FAIL  ${line}`);
  process.exit(1);
}
console.log(`grade tree at checkpoint ${at}: every rule holds`);
