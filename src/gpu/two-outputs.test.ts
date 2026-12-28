import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";

const OWN_PICTURE = [
  "src/draw/blocks/brush.ts",
  "src/far/strokes.ts",
  "src/lights/index.ts",
  "src/neon/mirror.ts",
  "src/player/smear.ts",
  "src/winter/cleared.ts",
];
test("a material in the street gives its colour with colorNode, because fragmentNode skips the second output and the draw is refused", () => {
  const found = globSync("src/**/*.{ts,tsx}").filter(
    (file) => !file.endsWith(".test.ts") && /\bfragmentNode\b/.test(readFileSync(file, "utf8")),
  );
  assert.deepEqual(found.sort(), OWN_PICTURE);
});
