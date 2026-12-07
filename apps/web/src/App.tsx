// The frame around every page: the side bar with the workspace and the links,
// and the page the address points at.
import { useEffect, useState } from "react";
import { fetchViewer, type Viewer } from "./api";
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
  const [paletteOpen, setPaletteOpen] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      setPaletteOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="shell">
      {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} />}
      <a className="skip" href="#main">
        Skip to content
      </a>
      <aside className="sidebar">
        <div className="workspace-mark">
          <span className="workspace-badge" aria-hidden="true">
            {viewer?.workspace?.name.slice(0, 1) ?? "·"}
          </span>
          <span className="workspace-name">{viewer?.workspace?.name ?? "iLinear"}</span>
        </div>
        <nav aria-label="Pages">
          <a href="#/board" aria-current={route.name === "board" ? "page" : undefined}>
            Board
          </a>
          <a href="#/settings" aria-current={route.name === "settings" ? "page" : undefined}>
            Settings
          </a>
        </nav>
        <div className="who">
          <Avatar name={viewer?.member.name ?? null} decorative />
          <span className="who-name">{viewer?.member.name ?? ""}</span>
          <button type="button" className="quiet" onClick={signOut}>
            Sign out
          </button>
        </div>
      </aside>
      <main id="main" className="page" tabIndex={-1}>
        <Page route={route} />
      </main>
    </div>
  );
}

function Page({ route }: { route: Match }) {
  if (route.name === "issue" && route.id) return <IssuePage id={route.id} />;
  if (route.name === "settings") return <Settings />;
  return <Board />;
}

function signOut() {
  forgetToken();
  goTo("#/sign-in");
}
