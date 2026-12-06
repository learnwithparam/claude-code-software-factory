// Shared by every holdout. A holdout tests the tree at ILINEAR_ROOT, so the same test can grade
// this repo, a checkpoint tag, or a copy with a reference fix applied.
import { join } from "node:path";

export const ROOT = process.env.ILINEAR_ROOT ?? join(import.meta.dir, "..");

// Import a module from the tree under test, for example load("services/api/src/app.ts").
export function load<T = Record<string, unknown>>(path: string): Promise<T> {
  return import(join(ROOT, path));
}

export const pathIn = (path: string) => join(ROOT, path);
