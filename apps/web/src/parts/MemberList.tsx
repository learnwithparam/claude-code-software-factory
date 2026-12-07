// The people in the signed-in workspace, with their email and role.
import { fetchMembers } from "../api";
import { useLoad } from "../hooks";
import { Avatar } from "./Avatar";

const ROLE_WORDS: Record<string, string> = { owner: "Owner", member: "Member", guest: "Guest" };

export function MemberList() {
  const { state } = useLoad(fetchMembers, "members");
  if (state.status === "loading") return <p className="status">Loading members…</p>;
  if (state.status === "failed") {
    return (
      <p className="status error" role="alert">
        Could not load members: {state.message}
      </p>
    );
  }
  return (
    <ul className="settings-list">
      {state.data.map((member) => (
        <li key={member.id} className="settings-row">
          <Avatar name={member.name} decorative />
          <div className="settings-row-text">
            <p className="settings-row-title">{member.name}</p>
            <p className="muted">{member.email}</p>
          </div>
          <span className="role">{ROLE_WORDS[member.role] ?? member.role}</span>
        </li>
      ))}
    </ul>
  );
}
