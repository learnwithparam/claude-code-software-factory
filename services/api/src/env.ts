// What every route can read from the request context once auth has run.
import type { Database } from "bun:sqlite";
import type { Member } from "@ilinear/schema";

export type AppOptions = {
  // Where debug request lines go. Tests pass a list to collect them.
  log?: (line: string) => void;
  // The clock. Tests pass a fixed time.
  now?: () => Date;
};

export type AppEnv = {
  Variables: {
    db: Database;
    member: Member;
    now: () => Date;
  };
};
