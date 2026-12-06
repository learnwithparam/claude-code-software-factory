// Who is signed in. This is a demo app: each demo member has a fixed demo token,
// and the page keeps it in local storage.
const TOKEN_KEY = "ilinear.token";

export type DemoMember = {
  token: string;
  name: string;
  workspace: string;
  role: string;
};

export const DEMO_MEMBERS: DemoMember[] = [
  { token: "demo-alice", name: "Alice", workspace: "Acme", role: "Owner" },
  { token: "demo-bob", name: "Bob", workspace: "Acme", role: "Member" },
  { token: "demo-gina", name: "Gina", workspace: "Acme", role: "Guest" },
  { token: "demo-carol", name: "Carol", workspace: "Globex", role: "Owner" },
];

export function savedToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function saveToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function forgetToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}
