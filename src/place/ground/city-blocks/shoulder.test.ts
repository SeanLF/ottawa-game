import assert from "node:assert/strict";
import { test } from "node:test";
import { mains, sideOf } from "./shoulder.ts";

const way = (rank: number, ...at: number[]) => [0, 1, 2, 0, 3.5, 100, rank, 0, 0, ...at];
const lanes = mains([way(5, -50, 64, 200, 64)]),
  at = (side: Float32Array, x: number, y: number) => side[(y / 2) * 65 + x / 2];
test("a highway, a ramp and a main road have a shoulder, a street of the neighbourhood has none", () => {
  assert.equal(
    mains([way(5, 0, 0, 9, 0), way(4, 0, 0, 9, 0), way(3, 0, 0, 9, 0), way(1, 0, 0, 9, 0), way(-1, 0, 0, 9, 0)]).length,
    2,
  );
});
test("the sides of the road count up to 4 m from its edge and end at 6 m", () => {
  const side = sideOf(lanes, 0, 0, 65, 2);
  assert.deepEqual(
    [64, 70, 74, 58].map((y) => at(side, 60, y)),
    [1, 1, 0, 1],
  );
});
test("a block far from the road has none", () => {
  assert.equal(Math.max(...sideOf(lanes, 0, 128, 65, 2)), 0);
});
test("two blocks agree on their common edge", () => {
  const slant = mains([way(4, 20, 20, 240, 110)]),
    a = sideOf(slant, 0, 0, 65, 2),
    b = sideOf(slant, 128, 0, 65, 2);
  for (let y = 0; y <= 128; y += 2) assert.ok(Math.abs(at(a, 128, y) - at(b, 0, y)) < 1e-5, String(y));
});
