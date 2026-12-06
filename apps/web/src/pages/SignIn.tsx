// Sign in by picking a demo member. Each one has a demo token; the board uses it
// for every call.

import { goTo } from "../hooks";
import { Avatar } from "../parts/Avatar";
import { DEMO_MEMBERS, type DemoMember, saveToken } from "../session";

export function SignIn() {
  const expired = window.location.hash.includes("?expired");
  return (
    <main className="sign-in">
      <div className="sign-in-card">
        <h1>Sign in to iLinear</h1>
        <p className="lead">This is a demo. Pick a member to see the board as them.</p>
        {expired && (
          <p className="notice" role="alert">
            Your sign-in ran out. Pick a member again.
          </p>
        )}
        <ul className="member-list">
          {DEMO_MEMBERS.map((member) => (
            <li key={member.token}>
              <MemberButton member={member} />
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

function MemberButton({ member }: { member: DemoMember }) {
  const choose = () => {
    saveToken(member.token);
    goTo("#/board");
  };
  return (
    <button type="button" className="member-choice" onClick={choose}>
      <Avatar name={member.name} decorative />
      <span className="member-name">{member.name}</span>
      <span className="member-meta">
        {member.role} in {member.workspace}
      </span>
    </button>
  );
}
