// Workspace settings: each workspace's name and slug.
// The webhook signing key never reaches the browser, so it is not shown here.

import { fetchWorkspaces } from "../api";
import { useLoad } from "../hooks";

export function Settings() {
  const { state } = useLoad(fetchWorkspaces, "workspaces");
  if (state.status === "loading") return <p className="status">Loading settings…</p>;
  if (state.status === "failed") {
    return (
      <p className="status error" role="alert">
        Could not load settings: {state.message}
      </p>
    );
  }
  return (
    <>
      <header className="page-header">
        <h1>Settings</h1>
      </header>
      <section className="settings" aria-labelledby="workspaces-heading">
        <h2 id="workspaces-heading">Workspaces</h2>
        <ul className="workspace-list">
          {state.data.map((workspace) => (
            <li key={workspace.id} className="workspace-row">
              <div>
                <p className="workspace-title">{workspace.name}</p>
                <p className="muted">{workspace.slug}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
