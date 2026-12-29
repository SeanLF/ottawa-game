import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

test("the lamps are written out, because Safari pays 30 ms a frame for any TSL loop in a surface", () => {
  const text = readFileSync("src/gpu/lamplight.ts", "utf8");
  assert.deepEqual(text.match(/\bLoop\s*\(/g) ?? [], []);
});
