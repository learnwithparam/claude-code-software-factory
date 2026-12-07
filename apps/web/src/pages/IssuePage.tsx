// One issue: its text and comments, and the fields you can change.
// A change sends the version we last saw, so two people can not overwrite each other.
import { type FormEvent, useState } from "react";
import {
  ApiError,
  addComment,
  fetchIssue,
  fetchMembers,
  type IssueChange,
  updateIssue,
} from "../api";
import { handleFailure, useLoad } from "../hooks";
import { PRIORITIES, STATES } from "../labels";
import { Avatar } from "../parts/Avatar";
import { LineIcon, PriorityIcon, StateIcon } from "../parts/Icons";
import type { IssueState, IssueWithComments, Member, Priority } from "../schema";

type IssueData = { issue: IssueWithComments; members: Member[] };

export function IssuePage({ id }: { id: string }) {
  const { state, setState, reload } = useLoad(async (): Promise<IssueData> => {
    const [issue, members] = await Promise.all([fetchIssue(id), fetchMembers()]);
    return { issue, members };
  }, id);
  const [notice, setNotice] = useState<string | null>(null);

  if (state.status === "loading") return <p className="status">Loading the issue…</p>;
  if (state.status === "failed") {
    return (
      <p className="status error" role="alert">
        Could not load this issue: {state.message}
      </p>
    );
  }
  const { issue, members } = state.data;
  const names = new Map(members.map((member) => [member.id, member.name]));

  const change = async (fields: Omit<IssueChange, "version">) => {
    setNotice(null);
    try {
      const saved = await updateIssue(issue.id, { ...fields, version: issue.version });
      setState({
        status: "ready",
        data: { members, issue: { ...saved, comments: issue.comments } },
      });
      setNotice("Saved.");
    } catch (failure) {
      const conflict = failure instanceof ApiError && failure.status === 409;
      if (conflict) reload();
      setNotice(
        conflict
          ? "Someone else changed this issue. It now shows their change."
          : handleFailure(failure),
      );
    }
  };

  const comment = async (text: string) => {
    const added = await addComment(issue.id, text);
    const comments = [...issue.comments, added];
    setState({ status: "ready", data: { members, issue: { ...issue, comments } } });
  };

  return (
    <div className="issue-layout">
      <article className="issue-main">
        <p className="breadcrumb">
          <a href="#/board">Board</a>
          <LineIcon name="chevron" />
          <span className="issue-key">{issue.key}</span>
        </p>
        <h1 className="issue-title">{issue.title}</h1>
        {issue.description ? (
          <p className="issue-description">{issue.description}</p>
        ) : (
          <p className="issue-description muted">This issue has no description.</p>
        )}
        <Comments issue={issue} names={names} onAdd={comment} />
      </article>
      <IssueFields issue={issue} names={names} notice={notice} onChange={change} />
    </div>
  );
}

type FieldsProps = {
  issue: IssueWithComments;
  names: Map<string, string>;
  notice: string | null;
  onChange: (fields: Omit<IssueChange, "version">) => void;
};

function IssueFields({ issue, names, notice, onChange }: FieldsProps) {
  const assignee = names.get(issue.assigneeId ?? "") ?? null;
  return (
    <aside className="issue-fields" aria-label="Issue fields">
      <label className="field">
        <span className="field-name">State</span>
        <span className="field-control">
          <StateIcon state={issue.state} />
          <select
            value={issue.state}
            onChange={(event) => onChange({ state: event.target.value as IssueState })}
          >
            {STATES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </span>
      </label>
      <label className="field">
        <span className="field-name">Priority</span>
        <span className="field-control">
          <PriorityIcon priority={issue.priority} />
          <select
            value={issue.priority}
            onChange={(event) => onChange({ priority: event.target.value as Priority })}
          >
            {PRIORITIES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </span>
      </label>
      <div className="field">
        <span className="field-name">Assignee</span>
        <span className="field-value">
          <Avatar name={assignee} decorative />
          {assignee ?? "No one"}
        </span>
      </div>
      <div className="field">
        <span className="field-name">Estimate</span>
        <span className="field-value">
          {issue.estimate === null ? "None" : `${issue.estimate} points`}
        </span>
      </div>
      {issue.labels.length > 0 && (
        <div className="field">
          <span className="field-name">Labels</span>
          <span className="field-value labels">
            {issue.labels.map((label) => (
              <span key={label} className="label">
                {label}
              </span>
            ))}
          </span>
        </div>
      )}
      <div className="field-group">
        <div className="field">
          <span className="field-name">Opened</span>
          <span className="field-value">{longDate(issue.createdAt)}</span>
        </div>
        <div className="field">
          <span className="field-name">Updated</span>
          <span className="field-value">{longDate(issue.updatedAt)}</span>
        </div>
      </div>
      <p className="save-notice" role="status">
        {notice}
      </p>
    </aside>
  );
}

type CommentsProps = {
  issue: IssueWithComments;
  names: Map<string, string>;
  onAdd: (text: string) => Promise<void>;
};

function Comments({ issue, names, onAdd }: CommentsProps) {
  const [draft, setDraft] = useState("");
  const [failure, setFailure] = useState<string | null>(null);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft.trim()) return;
    try {
      await onAdd(draft.trim());
      setDraft("");
      setFailure(null);
    } catch (problem) {
      setFailure(handleFailure(problem));
    }
  };
  return (
    <section className="comments" aria-labelledby="comments-heading">
      <h2 id="comments-heading">Comments</h2>
      <ol className="comment-list">
        <li className="event">
          <span className="event-dot" aria-hidden="true" />
          <p>
            {issue.key} opened <time dateTime={issue.createdAt}>{shortDate(issue.createdAt)}</time>
          </p>
        </li>
        {issue.comments.map((comment) => (
          <li key={comment.id} className="comment">
            <Avatar name={names.get(comment.authorId) ?? null} decorative />
            <div>
              <p className="comment-head">
                <strong>{names.get(comment.authorId) ?? "Someone"}</strong>
                <time dateTime={comment.createdAt}>{shortDate(comment.createdAt)}</time>
              </p>
              <p className="comment-body">{comment.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <form className="comment-form" onSubmit={submit}>
        <label htmlFor="new-comment" className="visually-hidden">
          Add a comment
        </label>
        <textarea
          id="new-comment"
          value={draft}
          rows={3}
          placeholder="Leave a comment"
          onChange={(event) => setDraft(event.target.value)}
        />
        {failure && (
          <p className="status error" role="alert">
            Could not add the comment: {failure}
          </p>
        )}
        <div className="comment-actions">
          <button type="submit" className="primary" disabled={!draft.trim()}>
            Add comment
          </button>
        </div>
      </form>
    </section>
  );
}

function shortDate(stamp: string): string {
  const date = new Date(stamp);
  if (Number.isNaN(date.getTime())) return stamp;
  return date.toLocaleDateString("en", { day: "numeric", month: "short" });
}

function longDate(stamp: string): string {
  const date = new Date(stamp);
  if (Number.isNaN(date.getTime())) return stamp;
  return date.toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });
}
