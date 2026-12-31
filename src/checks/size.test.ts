import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import config from "./size.json" with { type: "json" };

const root = join(import.meta.dirname, "..", ".."),
  known: Record<string, { lines: number; imports: number }> = config.known,
  sizeOf = (path: string) => {
    const text = readFileSync(join(root, path), "utf8");
    return { lines: text.split("\n").length - 1, imports: text.match(/^import\b/gm)?.length ?? 0 };
  };
test("a file over the limit is a known one, no larger than before, and its numbers follow it down", () => {
  const wrong: string[] = [];
  for (const path of globSync("src/**/*.{ts,tsx}", { cwd: root }).filter((one) => !one.includes(".test."))) {
    const size = sizeOf(path),
      most = known[path];
    if (!most) {
      if (size.lines > config.limit) wrong.push(`${path} has ${size.lines} lines, limit ${config.limit}: split it`);
      continue;
    }
    for (const key of ["lines", "imports"] as const) {
      if (size[key] > most[key]) wrong.push(`${path} grew to ${size[key]} ${key} from ${most[key]}`);
      if (size[key] < most[key] - config.slack[key]) wrong.push(`${path}: lower ${key} to ${size[key]} in size.json`);
    }
  }
  assert.deepEqual(wrong, []);
});
test("every known file still exists", () => {
  for (const path of Object.keys(known)) assert.ok(sizeOf(path).lines > 0, path);
});
