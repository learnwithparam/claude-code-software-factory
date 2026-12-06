// The one list of secret shapes. The repo test, the guard hook and the git pre-commit hook all use it.
// Each pattern is built from parts so this file does not match itself.
export const SECRET_SHAPES: { name: string; pattern: RegExp }[] = [
  { name: "an Anthropic key", pattern: new RegExp(`${"sk-"}ant-[A-Za-z0-9_-]{20,}`) },
  { name: "a GitHub token", pattern: new RegExp(`${"gh"}p_[A-Za-z0-9]{30,}`) },
  { name: "a private key", pattern: new RegExp(`-----BEGIN ${"[A-Z ]*"}PRIVATE KEY-----`) },
];

// Names the first secret shape found in the text, or returns null.
export function findSecret(text: string): string | null {
  return SECRET_SHAPES.find((shape) => shape.pattern.test(text))?.name ?? null;
}
