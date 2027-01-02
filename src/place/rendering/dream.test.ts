import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";

const HOME = "src/base/drawing/shader-nodes/dream-height-shader.ts";
const WIRING = new Set(["src/base/drawing/restyle.ts", "src/base/core/runtime-globals.ts"]);
const withoutReads = (text: string): string =>
  text
    .replace(/\bdream(?:At|ed)\(\s*uni\.uWave\.value\s*,/g, "")
    .replace(/\bedgeParts\(uni\.uWave\.value\)/g, "")
    .replace(/\bdreamless\(uni\.uWave\.value\)/g, "")
    .replace(/uni\.uWave\.value\.z\b/g, "")
    .replace(/uni\.uWave\.value\.set\(/g, "");

test("the edge of the dreamed city has one home on the card and one rule on the processor, so nothing follows another wave", () => {
  const own = [...globSync("src/**/*.ts"), ...globSync("src/**/*.tsx")].filter((f) => {
    if (/\.test\.tsx?$/.test(f) || f === HOME || WIRING.has(f)) return false;
    const text = readFileSync(f, "utf8");
    return /uniform\([^;]{0,90}uni\.uWave\.value/.test(text) || /uni\.uWave\.value/.test(withoutReads(text));
  });
  assert.deepEqual(own, []);
});
