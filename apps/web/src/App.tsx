// The frame around every page: the side bar with the workspace and the links,
// and the page the address points at.
import { useEffect } from "react";
import { fetchViewer, type Viewer } from "./api";
import { SidebarTop, SignOutButton } from "./frame/Sidebar";
import { goTo, useLoad, useRoute } from "./hooks";
import { Board } from "./pages/Board";
import { IssuePage } from "./pages/IssuePage";
import { Settings } from "./pages/Settings";
import { SignIn } from "./pages/SignIn";
import { Avatar } from "./parts/Avatar";
import { CommandPalette } from "./parts/CommandPalette";
import { type Match, ROUTES } from "./routes";
import { forgetToken, savedToken } from "./session";

export function App() {
  const route = useRoute();
  const token = savedToken();
  const needsSignIn = route.name !== "sign-in" && !token;
  useEffect(() => {
    if (needsSignIn) goTo("#/sign-in");
  }, [needsSignIn]);
  useEffect(() => {
    const title = ROUTES.find((entry) => entry.name === route.name)?.title;
    document.title = `${title} | iLinear`;
  }, [route.name]);

  if (route.name === "sign-in") return <SignIn />;
  if (needsSignIn) return null;
  return <Shell route={route} token={token ?? ""} />;
}

function Shell({ route, token }: { route: Match; token: string }) {
  const { state } = useLoad(fetchViewer, token);
  const viewer: Viewer | null = state.status === "ready" ? state.data : null;
  return (
    <div className="shell">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <aside className="sidebar">
        <SidebarTop viewer={viewer} route={route} />
        <div className="who">
          <Avatar name={viewer?.member.name ?? null} decorative />
          <span className="who-text">
            <span className="who-name">{viewer?.member.name ?? ""}</span>
            <span className="who-role">{viewer?.member.role ?? ""}</span>
          </span>
          <SignOutButton onSignOut={signOut} />
        </div>
      </aside>
      <main id="main" className="page" tabIndex={-1}>
        <Page route={route} />
      </main>
      <CommandPalette />
    </div>
  );
}

function Page({ route }: { route: Match }) {
  if (route.name === "issue" && route.id) return <IssuePage id={route.id} />;
  if (route.name === "settings") return <Settings />;
  // The key starts a fresh board for each view, so one view never shows another's cards.
  const viewId = new URLSearchParams(window.location.hash.split("?")[1]).get("view");
  return <Board key={viewId ?? ""} viewId={viewId} />;
}

function signOut() {
  forgetToken();
  goTo("#/sign-in");
}
