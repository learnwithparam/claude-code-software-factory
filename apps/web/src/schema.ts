// The shared shapes, as types only. Types vanish at build time, so no schema code
// ships to the browser.
export type {
  Comment,
  Filter,
  Issue,
  Member,
  View,
  Workspace,
} from "../../../packages/schema/src/index.ts";

import type { Comment, Issue } from "../../../packages/schema/src/index.ts";

export type IssueState = Issue["state"];
export type Priority = Issue["priority"];
export type IssueWithComments = Issue & { comments: Comment[] };
