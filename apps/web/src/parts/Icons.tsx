// The small marks next to each issue: a ring that fills as the state moves on,
// and bars that rise with the priority.
import { priorityLabel, stateLabel } from "../labels";
import type { IssueState, Priority } from "../schema";

const STATE_FILL: Record<IssueState, number> = {
  backlog: 0,
  todo: 0,
  in_progress: 0.5,
  in_review: 0.75,
  done: 1,
  canceled: 1,
};

const OUTER_RING = { cx: 8, cy: 8, r: 6.5 };
const INNER_RADIUS = 3.5;
const INNER_RING = { cx: 8, cy: 8, r: INNER_RADIUS };
const AROUND = 2 * Math.PI * INNER_RADIUS;

export function StateIcon({ state }: { state: IssueState }) {
  const fill = STATE_FILL[state];
  const showsFill = fill > 0 && state !== "canceled";
  return (
    <svg className={`state-icon state-${state}`} viewBox="0 0 16 16" role="img">
      <title>{stateLabel(state)}</title>
      <circle className="ring" {...OUTER_RING} />
      {showsFill && (
        <circle
          className="fill"
          {...INNER_RING}
          strokeDasharray={`${AROUND * fill} ${AROUND}`}
          transform="rotate(-90 8 8)"
        />
      )}
      {state === "canceled" && <path className="cross" d="M5.5 5.5l5 5M10.5 5.5l-5 5" />}
    </svg>
  );
}

const BARS: Record<Priority, number> = { none: 0, low: 1, medium: 2, high: 3, urgent: 3 };

// Bar number 0, 1, 2 from left to right; each one is taller than the last.
function barShape(bar: number) {
  return { x: 2 + bar * 4.5, y: 10 - bar * 3, width: 3, height: 4 + bar * 3, rx: 1 };
}

export function PriorityIcon({ priority }: { priority: Priority }) {
  const lit = BARS[priority];
  return (
    <svg className={`priority-icon priority-${priority}`} viewBox="0 0 16 16" role="img">
      <title>{priorityLabel(priority)}</title>
      {[0, 1, 2].map((bar) => (
        <rect key={bar} className={bar < lit ? "bar lit" : "bar"} {...barShape(bar)} />
      ))}
    </svg>
  );
}
