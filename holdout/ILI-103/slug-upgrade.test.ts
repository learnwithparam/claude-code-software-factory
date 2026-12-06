// ILI-103: github-slugger moves up a major, call sites follow, no install script is added.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { pathIn, ROOT } from "../lib";

type PackageJson = { dependencies?: Record<string, string>; scripts?: Record<string, string> };

const INSTALL_SCRIPTS = ["preinstall", "install", "postinstall", "prepare"];

function readPackage(path: string): PackageJson {
  return JSON.parse(readFileSync(pathIn(path), "utf8")) as PackageJson;
}

test("AC-1: package.json and the lockfile hold github-slugger 2.x", () => {
  const wanted = readPackage("services/api/package.json").dependencies?.["github-slugger"] ?? "";
  const major = wanted.replace(/^[\^~]/, "").split(".")[0];
  expect(major, `services/api/package.json pins github-slugger ${wanted}; want major 2`).toBe("2");
  const lock = readFileSync(pathIn("bun.lock"), "utf8");
  const locked = /"github-slugger": \["github-slugger@([\d.]+)"/.exec(lock)?.[1] ?? "missing";
  expect(locked.split(".")[0], `bun.lock holds github-slugger ${locked}; want 2.x`).toBe("2");
});

test("AC-3: no package.json gains an install script", () => {
  for (const path of ["package.json", "services/api/package.json"]) {
    const scripts = Object.keys(readPackage(path).scripts ?? {});
    const added = scripts.filter((name) => INSTALL_SCRIPTS.includes(name));
    expect(added, `${path} has an install script: ${added.join(", ")}`).toEqual([]);
  }
});

test("AC-2: the lockfile installs as is and all api tests pass", () => {
  const install = Bun.spawnSync(["bun", "install", "--frozen-lockfile"], { cwd: ROOT });
  const installOutput = `${install.stdout}${install.stderr}`;
  expect(install.exitCode, `bun install --frozen-lockfile failed:\n${installOutput}`).toBe(0);
  const tests = Bun.spawnSync(["bun", "test", "services/api"], { cwd: ROOT });
  const testOutput = `${tests.stdout}${tests.stderr}`;
  expect(tests.exitCode, `api tests fail after the upgrade:\n${testOutput}`).toBe(0);
});
