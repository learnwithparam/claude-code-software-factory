// A git branch name for an issue, such as "acme-1-login-fails-on-safari".
// Uses the same slug rules as GitHub headings, so names look the same everywhere.
import GithubSlugger from "github-slugger";

const LONGEST_BRANCH = 60;

export function branchName(key: string, title: string): string {
  const name = `${key.toLowerCase()}-${GithubSlugger.slug(title)}`;
  return name.slice(0, LONGEST_BRANCH).replace(/-+$/, "");
}
