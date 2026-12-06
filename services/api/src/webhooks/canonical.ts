// The canonical form of a webhook payload: keys sorted at every level, no spaces.
// The signature is an HMAC-SHA256 of this text, so sender and receiver agree byte for byte.
// ILI-114 ports this to crates/ilinear-engine (the `canonical` command).
import { createHmac } from "node:crypto";

export function canonicalize(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort();
    const pairs = keys.map((key) => `${JSON.stringify(key)}:${canonicalize(record[key])}`);
    return `{${pairs.join(",")}}`;
  }
  return JSON.stringify(value ?? null);
}

export function sign(payload: unknown, key: string): string {
  return createHmac("sha256", key).update(canonicalize(payload)).digest("hex");
}
