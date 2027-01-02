import assert from "node:assert/strict";
import { test } from "node:test";
import { beside, bodyAt, clearOf, offBoxes, offPosts, overPost, postStops, rideAt, STRIDE } from "./body-collision.ts";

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

test("a board stops low down, and is passed over once the feet are above it", () => {
  const board = { x: 0, y: 0, r: 0.12, tall: 1.2 };
  assert.equal(overPost(board, 0), false);
  assert.equal(overPost(board, 1.1), false);
  assert.equal(overPost(board, 1.3), true);
  assert.equal(overPost({ x: 0, y: 0, r: 0.2 }, 40), false);
});
test("coming down on top of a board pushes him out to one side instead of trapping him", () => {
  const board = [{ x: 0, y: 0, r: 0.5, tall: 1.2 }];
  assert.deepEqual(offPosts(board, 0.01, 0, 0.3, 1.3), [0.01, 0]);
  let x = 0.01,
    y = 0;
  for (const lift of [1.2, 1.0, 0.8, 0.5]) {
    [x, y] = offPosts(board, x, y, 0.3, lift);
    assert.ok(Math.hypot(x, y) >= 0.79, `${lift}: ${x},${y}`);
  }
});

test("the same elevated obstacle is clear below and above and blocks across its height", () => {
  const raised = { x: 0, y: 0, r: 0.2, span: { bottom: 77, top: 79 } };
  assert.equal(postStops(raised, { floor: 69, up: 6, high: 1.8 }), false);
  assert.equal(postStops(raised, { floor: 69, up: 8, high: 1.8 }), true);
  assert.equal(postStops(raised, { floor: 71.1, up: 8, high: 1.8 }), false);
});

test("a desk made of round posts, 0.75 m high, stops a walk and lets a jump over, on any storey", () => {
  const desk = [-0.4, 0, 0.4].map((x) => ({ x, y: 0, z: 70, r: 0.35, tall: 0.75 })),
    at = (up: number) => offPosts(desk, 0.1, 0.1, 0.25, { floor: 70, up, high: 1.7 });
  assert.notDeepEqual(at(0), [0.1, 0.1]);
  assert.notDeepEqual(at(0.7), [0.1, 0.1]);
  assert.deepEqual(at(0.8), [0.1, 0.1]);
  const shelf = { x: 0, y: 0, r: 0.3, span: { bottom: 72, top: 73 } };
  assert.equal(postStops(shelf, { floor: 70, up: 0, high: 1.7 }), false);
  assert.equal(postStops(shelf, { floor: 70, up: 1.22, high: 1.7 }), true);
  assert.equal(postStops({ x: 0, y: 0, r: 0.3 }, { floor: 70, up: 9, high: 1.7 }), true);
});

const rail = (high: number) => ({ edges: new Float32Array([-20, 0, 20, 0, 0.01, high, 70, -1]) });
const crosses = (high: number, up: (t: number) => number, pace = 5): boolean => {
  let y = -1.5;
  for (let t = 0; t < 1.2; t += 1 / 60) [, y] = clearOf([rail(high)], 0, y + pace / 60, bodyAt(70, up(t), 1.7), 0.42);
  return y > 0;
};
const leaps =
  (high: number) =>
  (t: number): number =>
    Math.max(0, high - 11 * (t - Math.sqrt(high / 11)) ** 2);
test("whoever stands or walks passes no rail from 0.3 m up, however low it is under his eyes", () => {
  for (let high = 0.3; high < 3; high += 0.05)
    assert.ok(!crosses(high, () => 0), `${high.toFixed(2)} m let him through`);
  assert.ok(
    crosses(0.2, () => 0),
    "a kerb is stepped over",
  );
});
test("a jump clears a rail that his feet clear, and no higher one", () => {
  assert.ok(crosses(0.9, leaps(1.22), 12));
  assert.ok(crosses(1.6, leaps(2.16), 12));
  assert.ok(!crosses(1.3, leaps(1.22), 12));
});
test("a ride stays on the deck: no hop, trick or speed takes it over a rail, and what falls from a roof is free", () => {
  for (const top of [0.55, 0.9])
    for (const hop of [0, 0.3, 0.9, 1.3])
      for (const speed of [4, 14, 25, 48]) {
        let y = -8;
        for (let k = 0; k < 90; k += 1)
          for (let part = 0; part < Math.ceil(speed / 60 / 0.3); part += 1)
            [, y] = clearOf([rail(top)], 0, y + Math.min(0.3, speed / 60), rideAt(70, hop, 1.7), 0.42);
        assert.ok(y < 0, `${speed} m/s, ${hop} m up, rail ${top}`);
      }
  assert.equal(beside(rail(0.9).edges, 0, rideAt(70, 3, 1.7)), false);
});
test("his head stops at what hangs over the street, also when only the jump brings it there", () => {
  const hangs = new Float32Array([0, 0, 10, 0, 2.6, 12, 70, 0]);
  assert.equal(beside(hangs, 0, bodyAt(70, 0, 1.7)), false);
  assert.equal(beside(hangs, 0, bodyAt(70, 1, 1.7)), true);
});
test("the walls of a house, drawn 0.3 m higher than its roof, do not hold him on that roof", () => {
  const eaves = new Float32Array([0, 0, 10, 0, 0, 12.3, 70, 0]);
  assert.equal(beside(eaves, 0, bodyAt(82, 0, 1.7, STRIDE.roof)), false);
  assert.equal(beside(eaves, 0, bodyAt(82, 0, 1.7)), true);
});
