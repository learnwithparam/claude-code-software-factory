// The board: every issue in the workspace, in one column per state.
// Canceled work folds into a narrow rail at the end, the way Linear hides it.
import { type ReactNode, useState } from "react";
import { fetchIssues, fetchIssuesCsv, fetchMembers, fetchViewer } from "../api";
import { useLoad } from "../hooks";
import { priorityRank, STATES } from "../labels";
import { Avatar } from "../parts/Avatar";
import { LineIcon, PriorityIcon, StateIcon } from "../parts/Icons";
import { issueHref } from "../routes";
import type { Issue, IssueState, Member } from "../schema";

type BoardData = { issues: Issue[]; members: Member[]; viewerId: string };
type Scope = "all" | "mine";

async function loadBoard(): Promise<BoardData> {
  const [issues, members, viewer] = await Promise.all([
    fetchIssues(),
    fetchMembers(),
    fetchViewer(),
  ]);
  return { issues, members, viewerId: viewer.member.id };
}

function byPriorityThenKey(left: Issue, right: Issue): number {
  const rank = priorityRank(left.priority) - priorityRank(right.priority);
  if (rank !== 0) return rank;
  return left.key.localeCompare(right.key, "en", { numeric: true });
}

function issueCount(total: number): string {
  return total === 1 ? "1 issue" : `${total} issues`;
}

export function Board() {
  const { state } = useLoad(loadBoard, "board");
  const [scope, setScope] = useState<Scope>("all");
  if (state.status === "loading") return <p className="status">Loading the board…</p>;
  if (state.status === "failed") {
    return (
      <p className="status error" role="alert">
        Could not load the board: {state.message}
      </p>
    );
  }
  const { members, viewerId } = state.data;
  const mine = state.data.issues.filter((issue) => issue.assigneeId === viewerId);
  const issues = scope === "mine" ? mine : state.data.issues;
  const names = new Map(members.map((member) => [member.id, member.name]));
  const done = issues.filter((issue) => issue.state === "done").length;
  return (
    <>
      <header className="page-header">
        <h1>Board</h1>
        <p className="count" data-testid="issue-count">
          {issueCount(issues.length)}
        </p>
        <p className="progress" title={`${done} of ${issues.length} done`}>
          <span className="progress-track" aria-hidden="true">
            <span
              className="progress-fill"
              style={{ width: `${issues.length ? (done / issues.length) * 100 : 0}%` }}
            />
          </span>
          {done} done
        </p>
        <fieldset className="scope">
          <legend className="visually-hidden">Show</legend>
          <ScopeButton current={scope} value="all" onPick={setScope}>
            All issues
          </ScopeButton>
          <ScopeButton current={scope} value="mine" onPick={setScope}>
            Assigned to me <span className="scope-count">{mine.length}</span>
          </ScopeButton>
        </fieldset>
        {/* The key clears an old error when the scope changes. */}
        <DownloadCsv key={scope} assigneeId={scope === "mine" ? viewerId : undefined} />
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

type ScopeProps = {
  current: Scope;
  value: Scope;
  onPick: (scope: Scope) => void;
  children: ReactNode;
};

function ScopeButton({ current, value, onPick, children }: ScopeProps) {
  return (
    <button type="button" aria-pressed={current === value} onClick={() => onPick(value)}>
      {children}
    </button>
  );
}

function saveFile(file: Blob, name: string): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

// Saves the issues the board shows as a CSV file.
function DownloadCsv({ assigneeId }: { assigneeId: string | undefined }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  async function download() {
    setBusy(true);
    setProblem(null);
    try {
      saveFile(await fetchIssuesCsv(assigneeId), "issues.csv");
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "request failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="download">
      <button type="button" disabled={busy} onClick={download}>
        Download CSV
      </button>
      {problem && (
        <p className="download-error" role="alert">
          Could not download the CSV: {problem}
        </p>
      )}
    </div>
  );
}

type ColumnProps = {
  state: IssueState;
  label: string;
  issues: Issue[];
  names: Map<string, string>;
};

function Column({ state, label, issues, names }: ColumnProps) {
  const folds = state === "canceled";
  const [open, setOpen] = useState(!folds);
  const headingId = `column-${state}`;
  const sorted = [...issues].sort(byPriorityThenKey);
  const heading = (
    <>
      <StateIcon state={state} />
      <span className="column-label">{label}</span>
      <span className="column-count">{issues.length}</span>
    </>
  );
  return (
    <section
      className={open ? "column" : "column folded"}
      aria-labelledby={headingId}
      data-state={state}
    >
      <h2 id={headingId} className="column-head">
        {folds ? (
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
            {heading}
            <LineIcon name="chevron" />
          </button>
        ) : (
          heading
        )}
      </h2>
      <div className="column-body" hidden={!open}>
        {sorted.length === 0 ? (
          <p className="column-empty">No issues</p>
        ) : (
          <ul className="cards">
            {sorted.map((issue) => (
              <li key={issue.id}>
                <IssueCard issue={issue} assignee={names.get(issue.assigneeId ?? "") ?? null} />
              </li>
            ))}
          </ul>
        )}
      </div>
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
        <span className="chip chip-icon">
          <PriorityIcon priority={issue.priority} />
        </span>
        {issue.estimate !== null && (
          <span className="chip estimate" title="Estimate in points">
            {issue.estimate} pt
          </span>
        )}
        {issue.labels.map((label) => (
          <span key={label} className="label" data-label={label}>
            {label}
          </span>
        ))}
      </span>
    </a>
  );
}
