// What a replay of ILI-107 must print as its last line, for the checkpoint a tree is at.
// At 08 it reaches draft_pr. Before 08 it stops at the stage docs/checkpoint-walk.md names.
export const STOP_COLUMN = "Factory replay stops at";

// The stage the walk doc lists for checkpoint NN, or null when the doc has no such row.
export function stopFromWalk(walkDoc: string, number: string): string | null {
  const rows = walkDoc.split("\n").filter((line) => line.startsWith("|"));
  const header = (rows[0] ?? "").split("|").map((cell) => cell.trim());
  const column = header.indexOf(STOP_COLUMN);
  if (column < 0) return null;
  const row = rows.find((line) => line.includes(`checkpoint/${number}-`));
  const cell = row?.split("|")[column]?.trim();
  return cell ? cell : null;
}

// Null when the ending is right; otherwise what is wrong, in one line.
export function endingProblem(
  at: string,
  last: string,
  code: number,
  walkDoc: string,
): string | null {
  if (at >= "08") {
    if (code === 0 && /^factory: ILI-107 reached draft_pr/.test(last)) return null;
    return `at checkpoint ${at} the replay must reach draft_pr, but it printed: ${last}`;
  }
  const stage = stopFromWalk(walkDoc, at);
  if (!stage) return `docs/checkpoint-walk.md has no "${STOP_COLUMN}" entry for checkpoint ${at}`;
  if (code === 1 && last.startsWith(`stopped at ${stage}: `)) return null;
  return `at checkpoint ${at} the replay must stop at ${stage}, but it printed: ${last}`;
}
