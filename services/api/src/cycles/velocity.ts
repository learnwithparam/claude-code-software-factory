// Velocity: points finished per cycle, averaged over the last three finished cycles.
// ILI-124 ports this to crates/ilinear-engine (the `velocity` command).
export type CycleDone = { id: string; endsAt: string; pointsDone: number };

const WINDOW = 3;

export function velocity(cycles: CycleDone[], now: string): number {
  const finished = cycles
    .filter((cycle) => cycle.endsAt <= now)
    .sort((first, second) => second.endsAt.localeCompare(first.endsAt))
    .slice(0, WINDOW);
  if (finished.length === 0) return 0;
  const total = finished.reduce((sum, cycle) => sum + cycle.pointsDone, 0);
  return Math.round((total / finished.length) * 100) / 100;
}
