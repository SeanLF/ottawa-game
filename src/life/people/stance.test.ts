import assert from "node:assert/strict";
import { test } from "node:test";
import { ease } from "./stance.ts";

const smooth = (a: number, b: number, u: number): number => {
  const t = Math.max(0, Math.min(1, (u - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
test("ease keeps its bounds first, as the old clamped smooth curve did", () => {
  for (const [a, b] of [
    [0, 1],
    [0.1, 0.35],
    [-2, 3],
    [0.52, 0.68],
  ])
    for (const u of [-1, a, a + (b - a) * 0.25, (a + b) / 2, b, b + 1]) assert.equal(ease(a, b, u), smooth(a, b, u));
});
