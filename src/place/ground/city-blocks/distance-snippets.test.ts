import assert from "node:assert/strict";
import { test } from "node:test";
import { away, close } from "./distance-snippets.ts";

const distance = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const smoothstep = (from: number, to: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const run = new Function(
  "distance",
  "abs",
  "smoothstep",
  "vAt",
  "uMe",
  "vRise",
  `const away1 = ${away}; return ${close};`,
);
const share = (ground: number, above: number, off: number): number =>
  run(distance, Math.abs, smoothstep, [off, 0], { xy: [0, 0], z: ground + above }, { x: ground });
const YORK = 62.9,
  PARLIAMENT = 81.2,
  EYES = 1.7;

test("a walker sees the same near ground on Parliament Hill as on York Street", () => {
  for (const off of [0, 5, 20, 40, 60, 90])
    assert.ok(Math.abs(share(PARLIAMENT, EYES, off) - share(YORK, EYES, off)) < 1e-6);
});
test("the ground at his feet is drawn in full, wherever he stands", () => {
  for (const ground of [YORK, PARLIAMENT]) assert.equal(share(ground, EYES, 0), 1);
});
test("from high above, the ground below him is drawn in its far form", () => {
  for (const ground of [YORK, PARLIAMENT]) assert.equal(share(ground, 100, 0), 0);
});
