// The board: every issue in the workspace, in one column per state.
import { fetchIssues, fetchMembers } from "../api";
import { useLoad } from "../hooks";
import { priorityRank, STATES } from "../labels";
import { Avatar } from "../parts/Avatar";
import { PriorityIcon, StateIcon } from "../parts/Icons";
import { issueHref } from "../routes";
import type { Issue, IssueState, Member } from "../schema";

type BoardData = { issues: Issue[]; members: Member[] };

async function loadBoard(filter: string | null): Promise<BoardData> {
  const [issues, members] = await Promise.all([fetchIssues(filter), fetchMembers()]);
  return { issues, members };
}

// A saved view opens the board as #/board?filter=<json>.
function filterInAddress(): string | null {
  const query = window.location.hash.split("?")[1] ?? "";
  return new URLSearchParams(query).get("filter");
}

function byPriorityThenKey(left: Issue, right: Issue): number {
  const rank = priorityRank(left.priority) - priorityRank(right.priority);
  if (rank !== 0) return rank;
  return left.key.localeCompare(right.key, "en", { numeric: true });
}

export function Board() {
  const filter = filterInAddress();
  const { state } = useLoad(() => loadBoard(filter), `board:${filter ?? ""}`);
  if (state.status === "loading") return <p className="status">Loading the board…</p>;
  if (state.status === "failed") {
    return (
      <p className="status error" role="alert">
        Could not load the board: {state.message}
      </p>
    );
  }
  const { issues, members } = state.data;
  const names = new Map(members.map((member) => [member.id, member.name]));
  const count = issues.length === 1 ? "1 issue" : `${issues.length} issues`;
  return (
    <>
      <header className="page-header">
        <h1>Board</h1>
        <p className="count" data-testid="issue-count">
          {count}
        </p>
      </header>
      <div className="columns">
        {STATES.map((column) => (
          <Column
            key={column.value}
            state={column.value}
            label={column.label}
            issues={issues.filter((issue) => issue.state === column.value)}
            names={names}
          />
        ))}
      </div>
    </>
  );
}

type ColumnProps = {
  state: IssueState;
  label: string;
  issues: Issue[];
  names: Map<string, string>;
};

function Column({ state, label, issues, names }: ColumnProps) {
  const headingId = `column-${state}`;
  const sorted = [...issues].sort(byPriorityThenKey);
  return (
    <section className="column" aria-labelledby={headingId}>
      <h2 id={headingId} className="column-head">
        <StateIcon state={state} />
        <span>{label}</span>
        <span className="column-count">{issues.length}</span>
      </h2>
      {sorted.length === 0 ? (
        <p className="column-empty">Nothing here.</p>
      ) : (
        <ul className="cards">
          {sorted.map((issue) => (
            <li key={issue.id}>
              <IssueCard issue={issue} assignee={names.get(issue.assigneeId ?? "") ?? null} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function IssueCard({ issue, assignee }: { issue: Issue; assignee: string | null }) {
  return (
    <a className="card" href={issueHref(issue.id)} data-issue-key={issue.key}>
      <span className="card-top">
        <span className="issue-key">{issue.key}</span>
        <Avatar name={assignee} />
      </span>
      <span className="card-title">{issue.title}</span>
      <span className="card-meta">
        <PriorityIcon priority={issue.priority} />
        {issue.estimate !== null && (
          <span className="estimate" title="Estimate in points">
            {issue.estimate} pt
          </span>
        )}
        {issue.labels.map((label) => (
          <span key={label} className="label">
            {label}
          </span>
        ))}
      </span>
    </a>
  );
}
