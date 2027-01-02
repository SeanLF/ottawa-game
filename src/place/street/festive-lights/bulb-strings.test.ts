import assert from "node:assert/strict";
import { test } from "node:test";
import { bulbsOn, grown, hung } from "./bulb-strings.ts";

test("a big tree has more bulbs, within half and five times the usual", () => {
  assert.deepEqual([bulbsOn(1, 1, 120), bulbsOn(11, 2, 120), bulbsOn(40, 20, 120)], [60, 120, 600]);
});
test("bulbs hang between a fifth of the tree and its top, inside its crown, in one colour", () => {
  const { at, dye } = hung([[10, 20, 3, 10, 2]], 120, [
    [1, 0, 0],
    [0, 1, 0],
  ]);
  assert.equal(at.length / 3, dye.length / 4);
  assert.ok(at.length);
  for (let k = 0; k < at.length; k += 3) {
    assert.ok(at[k + 1] >= 5.2 && at[k + 1] <= 13);
    assert.ok(Math.hypot(at[k] - 10, at[k + 2] + 20) < 2.2);
  }
  assert.equal(new Set(Array.from({ length: dye.length / 4 }, (_, k) => dye[k * 4])).size, 1);
});
test("lights hang only on a tree that stands, and by the list where the ground has not loaded", () => {
  const listed = [
      [10, 20, 3, 10, 2],
      [50, 20, 3, 10, 2],
      [900, 20, 3, 10, 2],
    ],
    rows = grown(listed, {
      settled: (x) => x < 900,
      posts: (x) => [{ x, y: 20 }, ...(x === 50 ? [{ x: 50.1, y: 20, z: 4, skirt: 2 }] : [])],
    });
  assert.deepEqual(rows, [
    [50.1, 20, 4, 10, 2, 1],
    [900, 20, 3, 10, 2, 2],
  ]);
});
