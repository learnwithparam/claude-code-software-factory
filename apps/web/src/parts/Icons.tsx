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

// Line icons for the side bar and small controls. Each one sits next to its own words,
// so screen readers skip it.
const LINE_PATHS = {
  board: "M2.5 3.5h3v9h-3zM6.5 3.5h3v6h-3zM10.5 3.5h3v4h-3z",
  settings:
    "M8 5.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8zM8 1.8v1.6M8 12.6v1.6" +
    "M3.6 3.6l1.1 1.1M11.3 11.3l1.1 1.1M1.8 8h1.6M12.6 8h1.6" +
    "M3.6 12.4l1.1-1.1M11.3 4.7l1.1-1.1",
  signOut: "M9.5 3H12.5V13H9.5M6.5 5.5L4 8l2.5 2.5M4 8h6.5",
  chevron: "M6 4l4 4-4 4",
  lock: "M4.5 7.5h7v5.5h-7zM6 7.5V5.5a2 2 0 0 1 4 0v2",
  calendar: "M3 4.5h10v8.5H3zM3 7h10M5.5 3v2.5M10.5 3v2.5",
} as const;

export type LineName = keyof typeof LINE_PATHS;

export function LineIcon({ name }: { name: LineName }) {
  return (
    <svg className="line-icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d={LINE_PATHS[name]} />
    </svg>
  );
}
