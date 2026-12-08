// Every server in the repo starts on the port config/ports.ts names, and no code
// or doc tells anyone to use a framework default port.
import { expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { PORTS } from "../config/ports";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("the api, the web page and the board start on the ports in config/ports.ts", () => {
  expect(read("services/api/src/server.ts")).toContain(`process.env.PORT ?? ${PORTS.api}`);
  const vite = read("apps/web/vite.config.ts");
  expect(vite).toContain(`port: ${PORTS.web},`);
  expect(vite).toContain(`"/api": "http://localhost:${PORTS.api}"`);
  expect(read("factory/cli.ts")).toContain(`flag("--port") ?? ${PORTS.board}`);
});

test("no file outside recordings and holdouts names a default port", () => {
  const defaults = ["localhost:3000", "localhost:5173", "localhost:4100", "port 3000", "?? 3000"];
  const hits = defaults.flatMap((needle) => {
    try {
      return execFileSync(
        "git",
        ["grep", "-n", "-F", needle, "--", ".", ":!finished", ":!holdout", ":!tests/ports.test.ts"],
        { encoding: "utf8" },
      )
        .trim()
        .split("\n");
    } catch {
      return [];
    }
  });
  expect(hits).toEqual([]);
});
