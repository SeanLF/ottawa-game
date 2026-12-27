import assert from "node:assert/strict";
import { test } from "node:test";
import { fieldOf } from "./field.ts";

const plot = (i: number, j: number, high: (x: number, y: number) => number) => ({
  i,
  j,
  n: 3,
  ground: Float32Array.from({ length: 9 }, (_, k) => high(i * 4 + (k % 3) * 2, j * 4 + Math.floor(k / 3) * 2)),
});
test("a slope over four blocks reads the same at every place", () => {
  const slope = (x: number, y: number) => x + y * 10,
    { data, side, x, y, wide } = fieldOf(
      [
        [3, 5],
        [4, 5],
        [3, 6],
        [4, 6],
      ].map(([i, j]) => plot(i, j, slope)),
      4,
    ),
    step = wide / side;
  assert.deepEqual([side, x, y, wide], [4, 12, 20, 8]);
  for (let row = 0; row < side; row += 1)
    for (let col = 0; col < side; col += 1)
      assert.equal(data[row * side + col], slope(x + (col + 0.5) * step, y + wide - (row + 0.5) * step));
});
