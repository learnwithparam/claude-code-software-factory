// Workspace settings: each workspace's name, slug and webhook signing key.

// Use the api's own helpers so the masked key here always matches what the api signs with.
import { maskKey, signingKeyFor } from "../../../../services/api/src/secrets";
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
        <p className="muted">
          The signing key proves a webhook came from iLinear. Only the last four characters show.
        </p>
        <ul className="workspace-list">
          {state.data.map((workspace) => (
            <li key={workspace.id} className="workspace-row">
              <div>
                <p className="workspace-title">{workspace.name}</p>
                <p className="muted">{workspace.slug}</p>
              </div>
              <div className="key">
                <span className="field-name">Signing key</span>
                <code>{maskKey(signingKeyFor(workspace.id))}</code>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
