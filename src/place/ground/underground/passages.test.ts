import assert from "node:assert/strict";
import { test } from "node:test";
import { cut, follows, lookup, parted, type Sheet, upright } from "./passages.ts";

const ramp: Sheet = { v: [0, 0, 66, 10, 0, 67, 10, 4, 67, 0, 4, 66], t: [0, 1, 2, 0, 2, 3] };
test("the floor has the height of its mesh everywhere, and none beside it", () => {
  const at = lookup([ramp]);
  for (const [x, y, z] of [
    [0, 0, 66],
    [5, 2, 66.5],
    [10, 4, 67],
    [2.5, 3.9, 66.25],
  ])
    assert.ok(Math.abs((at(x, y) ?? 0) - z) < 1e-6, `${x} ${y} ${at(x, y)}`);
  assert.deepEqual([at(-0.1, 2), at(5, 4.1), at(40, 40)], [null, null, null]);
});
test("the path of the tunnel goes down with it, a path that crosses above stays on the ground", () => {
  const ways = [[0, 0, 66, 20, 0, 66]];
  assert.equal(follows(ways, [4, 0.3], [6, 0.3]), true);
  assert.equal(follows(ways, [6, 0.3], [4, 0.3]), true);
  assert.equal(follows(ways, [5, -1], [5, 1]), false);
  assert.equal(follows(ways, [4, 3], [6, 3]), false);
});
test("the opening takes its triangles out of the ground and puts back what is left of them", () => {
  assert.deepEqual(
    cut([0, 1, 2, 1, 3, 2, 4, 5, 6], 7, { gone: [1], left: [0, 0, 1, 0, 0, 1] }),
    [0, 1, 2, 4, 5, 6, 7, 8, 9],
  );
});
test("pieces of the ground beside an opening are lit like the ground around them", () => {
  const n = 3,
    at = new Float32Array((n * n + 2) * 3),
    normal = {
      getComponent: (k: number, c: number) => at[k * 3 + c],
      setXYZ: (k: number, x: number, y: number, z: number) => at.set([x, y, z], k * 3),
    };
  for (let k = 0; k < n * n; k += 1) at.set([0.6, 0.8, 0], k * 3);
  upright(normal, n, [1, 1, 3.5, 0.2]);
  for (const k of [9, 10])
    assert.deepEqual(
      [...at.slice(k * 3, k * 3 + 3)].map((v) => Math.round(v * 100) / 100),
      [0.6, 0.8, 0],
    );
});
test("a stair that comes down to a ramp finds a gap in its wall as wide as itself, and one that passes above it does not", () => {
  const wall = [0, 0, 0, 1, 64.2, 66, 4, 0, 0, 1, 64.2, 66, 8, 0, 0, 1, 64.2, 66],
    stair = (z: number) => (x: number, _: number) => (x > 3 && x < 5 ? z : null),
    ends = (runs: [number, number[]][]) =>
      runs.map(([, n]) => [n[0], n[n.length - 6]].map((v) => Math.round(v * 10) / 10));
  assert.deepEqual(ends(parted([[1, wall]], stair(64.5))), [
    [0, 3],
    [5, 8],
  ]);
  assert.deepEqual(parted([[1, wall]], stair(68)), [[1, wall]]);
  assert.deepEqual(parted([[2, wall]], stair(64.5)), [[2, wall]]);
});
