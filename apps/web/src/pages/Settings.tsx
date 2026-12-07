// Workspace settings: each workspace's name and slug. The webhook signing key stays on the server.

import { fetchWorkspaces } from "../api";
import { useLoad } from "../hooks";
import { LineIcon } from "../parts/Icons";
import { MemberList } from "../parts/MemberList";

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
      <div className="settings">
        <section className="settings-section" aria-labelledby="workspaces-heading">
          <h2 id="workspaces-heading">Workspaces</h2>
          <ul className="workspace-list settings-list">
            {state.data.map((workspace) => (
              <li key={workspace.id} className="workspace-row settings-row">
                <span className="workspace-badge" aria-hidden="true">
                  {workspace.name.slice(0, 1)}
                </span>
                <div className="settings-row-text">
                  <p className="workspace-title settings-row-title">{workspace.name}</p>
                  <p className="muted">Slug {workspace.slug}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section className="settings-section" aria-labelledby="members-heading">
          <h2 id="members-heading">Members</h2>
          <MemberList />
        </section>
        <section className="settings-section" aria-labelledby="signing-heading">
          <h2 id="signing-heading">Webhook signing key</h2>
          <div className="settings-list">
            <div className="settings-row">
              <span className="settings-row-icon">
                <LineIcon name="lock" />
              </span>
              <p className="settings-row-text muted">
                The webhook signing key proves a webhook came from iLinear. It is kept on the server
                and never shown here.
              </p>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
