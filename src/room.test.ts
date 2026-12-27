import assert from "node:assert/strict";
import { test } from "node:test";
import { beside, clearOf, offBoxes, offPosts } from "./room.ts";

const wall = (ax: number, ay: number, bx: number, by: number) => [ax, ay, bx, by, 0, 12, 70, 0];
test("nobody ends up with their eye in a wall, corner or narrow gap", () => {
  const house = {
    edges: new Float32Array([...wall(0, 0, 10, 0), ...wall(10, 0, 10, 8), ...wall(10, 8, 0, 8), ...wall(0, 8, 0, 0)]),
  };
  for (const [x, y] of [
    [5, -0.1],
    [5, -0.69],
    [10.05, -0.05],
    [10.2, 4],
    [-0.3, 8.3],
  ]) {
    const [a, b] = clearOf([house], x, y, 71.7),
      far = Math.hypot(Math.max(0 - a, 0, a - 10), Math.max(0 - b, 0, b - 8));
    assert.ok(far > 0.69, `${x},${y} ended ${far.toFixed(2)} m from the wall`);
  }
});
test("flying over a roof is not blocked by the walls below", () => {
  const house = { edges: new Float32Array(wall(0, 0, 10, 0)) };
  assert.deepEqual(clearOf([house], 5, -0.1, 90), [5, -0.1]);
});
test("you walk round a lamppost, not through it", () => {
  let x = 0,
    y = 0.01;
  for (let k = 0; k < 60; k += 1) {
    [x, y] = offPosts([{ x: 2, y: 0, r: 0.2 }], x + 0.08, y);
    assert.ok(Math.hypot(x - 2, y) > 0.51);
  }
  assert.ok(x > 3, `stuck at ${x.toFixed(2)}`);
});
test("a parked car is solid from every side", () => {
  const car = { x: 0, y: 0, dx: 0, dy: 1, front: 2.2, rear: -2.2, wide: 1.8 };
  for (const [x, y] of [
    [0.5, 0],
    [-0.5, 0],
    [0, 2],
    [0, -2],
    [0.9, 2.3],
  ]) {
    const [a, b] = offBoxes([car], x, y);
    assert.ok(Math.abs(a) > 1.24 || Math.abs(b) > 2.54, `${x},${y} stayed in at ${a},${b}`);
  }
  assert.deepEqual(offBoxes([car], 3, 0), [3, 0]);
});
test("the wall of a house that hangs over a street stands at its floors and not at the street", () => {
  const hangs = new Float32Array([0, 0, 10, 0, 4.5, 12, 70, 0]);
  assert.deepEqual(
    [71.7, 73.9, 76, 81, 90].map((z) => beside(hangs, 0, z)),
    [false, false, true, true, false],
  );
});
