import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import moved from "../tools/moved.json" with { type: "json" };

const were = new Set(
  Object.entries(moved)
    .filter(([from]) => from.endsWith(".mjs"))
    .map(([, to]) => to),
);

export const makers =
  (root: string) =>
  (file: string): boolean => {
    if (were.has(file)) return true;
    if (!/\.tsx?$/.test(file) || /\.test\.tsx?$/.test(file) || !existsSync(join(root, file))) return false;
    return /^\/\/ @ts-nocheck|from "(?:node:fs|node:child_process|sharp)/m.test(readFileSync(join(root, file), "utf8"));
  };
