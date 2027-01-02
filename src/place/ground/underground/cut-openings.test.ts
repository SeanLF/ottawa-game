import assert from "node:assert/strict";
import { test } from "node:test";
import { around, carve } from "./cut-openings.ts";

const size = (left: number[]): number => {
  let sum = 0;
  for (let k = 0; k < left.length; k += 6)
    sum +=
      ((left[k + 2] - left[k]) * (left[k + 5] - left[k + 1]) - (left[k + 3] - left[k + 1]) * (left[k + 4] - left[k])) /
      2;
  return sum;
};
const hole = [
  [3, 3],
  [9, 5],
  [8, 8],
  [2, 6],
] as const;
test("the opening is as large as the hole, and every piece still faces up", () => {
  const { gone, left } = carve({}, hole)["0,0"],
    holeSize = 2 * gone.length - size(left);
  let own = 0;
  hole.forEach(([x, y], k) => {
    const [u, v] = hole[(k + 1) % 4];
    own += (x * v - u * y) / 2;
  });
  assert.ok(Math.abs(holeSize - own) < 0.02, `${holeSize} ${own}`);
  for (let k = 0; k < left.length; k += 6) assert.ok(size(left.slice(k, k + 6)) > -1e-9);
});
test("a hole over the border of two blocks opens both, and one beside an earlier opening keeps that", () => {
  const over = [
      [126, 10],
      [131, 10],
      [131, 13],
      [126, 13],
    ] as const,
    both = carve({}, over);
  assert.deepEqual(Object.keys(both).sort(), ["0,0", "1,0"]);
  const twice = carve(carve({}, hole), hole);
  assert.ok(Math.abs(size(twice["0,0"].left) - size(carve({}, hole)["0,0"].left)) < 0.02);
});
test("a hole that misses a shape leaves it alone", () => {
  assert.equal(
    around(
      [
        [0, 0],
        [1, 0],
        [0, 1],
      ],
      [
        [5, 5],
        [6, 5],
        [6, 6],
        [5, 6],
      ],
    ),
    null,
  );
});
