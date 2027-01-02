import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";

const OWN_PICTURE = [
  "src/base/drawing/blocks/brush.ts",
  "src/place/nature/distance/strokes.ts",
  "src/place/nature/winter/cleared.ts",
  "src/place/street/festive-lights/index.ts",
];
test("a material in the street gives its colour with colorNode, because fragmentNode skips the second output and the draw is refused", () => {
  const found = globSync("src/**/*.{ts,tsx}").filter(
    (file) => !file.endsWith(".test.ts") && /\bfragmentNode\b/.test(readFileSync(file, "utf8")),
  );
  assert.deepEqual(found.sort(), OWN_PICTURE);
});
