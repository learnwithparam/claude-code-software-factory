// The key shapes live with the hooks, so a repo that copies .claude/ gets them. This re-export
// keeps one source for the scripts that scan for keys too.
export { findSecret } from "../.claude/hooks/secret-shapes";
