// The top of the side bar: the workspace, then a link per page with its icon.
import type { Viewer } from "../api";
import { LineIcon, type LineName } from "../parts/Icons";
import type { Match } from "../routes";

const LINKS: { name: Match["name"]; label: string; href: string; icon: LineName }[] = [
  { name: "board", label: "Board", href: "#/board", icon: "board" },
  { name: "settings", label: "Settings", href: "#/settings", icon: "settings" },
];

export function SidebarTop({ viewer, route }: { viewer: Viewer | null; route: Match }) {
  const workspace = viewer?.workspace?.name;
  return (
    <>
      <div className="workspace-mark">
        <span className="workspace-badge" aria-hidden="true">
          {workspace?.slice(0, 1) ?? ""}
        </span>
        <span className="workspace-name">{workspace ?? ""}</span>
      </div>
      <nav className="nav" aria-label="Pages">
        {LINKS.map((link) => (
          <a
            key={link.name}
            href={link.href}
            aria-current={route.name === link.name ? "page" : undefined}
          >
            <LineIcon name={link.icon} />
            {link.label}
          </a>
        ))}
      </nav>
    </>
  );
}

export function SignOutButton({ onSignOut }: { onSignOut: () => void }) {
  return (
    <button type="button" className="quiet sign-out" onClick={onSignOut} title="Sign out">
      <LineIcon name="signOut" />
      <span className="visually-hidden">Sign out</span>
    </button>
  );
}
