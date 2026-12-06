// Webhook signing keys, one per workspace. Server-only: these values sign outgoing webhooks.
// The seed values are made-up demo values, not real keys.
const SIGNING_KEYS: Record<string, string> = {
  "ws-acme": "whsk_demo_acme_7f3a9c2e1b",
  "ws-globex": "whsk_demo_globex_4d8b6a0f5c",
};

export function signingKeyFor(workspaceId: string): string {
  return SIGNING_KEYS[workspaceId] ?? "";
}

// Shows only the last four characters, for a settings page.
export function maskKey(value: string): string {
  if (value.length <= 4) return "****";
  return `${"*".repeat(value.length - 4)}${value.slice(-4)}`;
}
