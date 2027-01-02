import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const SRC = new URL("../../", import.meta.url),
  SKIP = [
    "base/city-styles/",
    "base/drawing/shader-nodes/dream-height-shader.ts",
    "base/drawing/wave.ts",
    "place/rendering/era-blend.ts",
  ],
  CALL = /\b(?:oldHere|oldAt|dreamAt|dreamed)\(/g;

test("each file calls the old city or dream test fewer times than before", () => {
  const rows = JSON.parse(readFileSync(new URL("./direct.json", import.meta.url), "utf8")) as Record<string, number>;
  const files = readdirSync(SRC, { recursive: true, encoding: "utf8" }).filter(
    (f) => f.endsWith(".ts") && !f.includes(".test.") && !SKIP.some((s) => f === s || f.startsWith(s)),
  );
  const counts = Object.fromEntries(
    files.flatMap((f) => {
      const n = [...readFileSync(new URL(f, SRC), "utf8").matchAll(CALL)].length;
      return n > 0 ? [[`src/${f}`, n]] : [];
    }),
  );
  assert.deepEqual(Object.keys(rows), [...Object.keys(rows)].sort(), "sorted by name");
  assert.deepEqual(
    Object.entries(counts).filter(([file, n]) => !(file in rows) || n > rows[file]),
    [],
    "use setAt or shownHere from the city table",
  );
  assert.deepEqual(
    Object.entries(rows).filter(([file, n]) => (counts[file] ?? 0) < n),
    [],
    "lower the row in direct.json",
  );
});
