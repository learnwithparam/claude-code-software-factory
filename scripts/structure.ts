// Where things are. Every other script asks this file.
import { join } from "node:path";

export const ROOT = join(import.meta.dir, "..");
