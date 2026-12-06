// Small React hooks the pages share: the current address, and loading data.
import { useCallback, useEffect, useState } from "react";
import { ApiError } from "./api";
import { type Match, matchRoute } from "./routes";
import { forgetToken } from "./session";

export function useRoute(): Match {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return matchRoute(hash);
}

export function goTo(hash: string): void {
  window.location.hash = hash;
}

export type Loaded<Data> =
  | { status: "loading" }
  | { status: "failed"; message: string }
  | { status: "ready"; data: Data };

// A 401 means the token is not valid any more: drop it and go back to sign in.
export function handleFailure(failure: unknown): string {
  if (failure instanceof ApiError && failure.status === 401) {
    forgetToken();
    goTo("#/sign-in?expired");
  }
  return failure instanceof Error ? failure.message : "Something went wrong.";
}

export function useLoad<Data>(load: () => Promise<Data>, key: string) {
  const [state, setState] = useState<Loaded<Data>>({ status: "loading" });
  // key names what load reads, so a new key loads again.
  const run = useCallback(() => {
    load()
      .then((data) => setState({ status: "ready", data }))
      .catch((failure) => setState({ status: "failed", message: handleFailure(failure) }));
  }, [key]);
  useEffect(run, [run]);
  return { state, setState, reload: run };
}
