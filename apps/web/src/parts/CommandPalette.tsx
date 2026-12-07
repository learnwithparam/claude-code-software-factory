// The Cmd+K palette: a search box over saved views and issues. Choosing a view opens
// the board with its filter; choosing an issue opens the issue page.
import { useEffect, useRef, useState } from "react";
import { fetchIssues, fetchViews } from "../api";
import { useLoad } from "../hooks";
import { issueHref } from "../routes";
import type { Issue, View } from "../schema";

const EMPTY_QUERY_ISSUES = 10;

type PaletteData = { views: View[]; issues: Issue[] };

async function loadPalette(): Promise<PaletteData> {
  const [views, issues] = await Promise.all([fetchViews(), fetchIssues()]);
  return { views, issues };
}

function contains(text: string, query: string): boolean {
  return text.toLowerCase().includes(query.toLowerCase());
}

function viewHref(view: View): string {
  return `#/board?filter=${encodeURIComponent(JSON.stringify(view.filter))}`;
}

export function CommandPalette({ onClose }: { onClose: () => void }) {
  const { state } = useLoad(loadPalette, "palette");
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);

  const text = query.trim();
  const data = state.status === "ready" ? state.data : { views: [], issues: [] };
  const views = data.views.filter((view) => contains(view.name, text));
  const matching = data.issues.filter(
    (issue) => contains(issue.title, text) || contains(issue.key, text),
  );
  const issues = text ? matching : matching.slice(0, EMPTY_QUERY_ISSUES);

  return (
    <div className="palette-backdrop">
      <div
        className="palette"
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose();
        }}
      >
        <input
          ref={input}
          type="search"
          className="palette-input"
          aria-label="Search views and issues"
          placeholder="Search views and issues"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {state.status === "loading" && <p className="status">Loading…</p>}
        {state.status === "failed" && (
          <p className="status error" role="alert">
            Could not load the palette: {state.message}
          </p>
        )}
        {state.status === "ready" && views.length === 0 && issues.length === 0 && (
          <p className="status">Nothing matches.</p>
        )}
        {views.length > 0 && (
          <section aria-label="Views">
            <h2 className="palette-head">Views</h2>
            <ul className="palette-list">
              {views.map((view) => (
                <li key={view.id}>
                  <a href={viewHref(view)} onClick={onClose}>
                    {view.name}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
        {issues.length > 0 && (
          <section aria-label="Issues">
            <h2 className="palette-head">Issues</h2>
            <ul className="palette-list">
              {issues.map((issue) => (
                <li key={issue.id}>
                  <a href={issueHref(issue.id)} onClick={onClose}>
                    <span className="issue-key">{issue.key}</span> {issue.title}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
        <button type="button" className="quiet" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
