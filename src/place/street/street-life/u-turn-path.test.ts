import assert from "node:assert/strict";
import { test } from "node:test";
import { paceAt, round } from "./u-turn-path.ts";

const START = { x: 0, y: 0, face: 0 };
for (const [what, across, radius] of [
  ["a car between two lanes", 3.2, 4.6],
  ["a car over a wide street", 13, 4.6],
  ["a bicycle", 7, 1.8],
  ["a bicycle on a narrow path", 2, 1.8],
] as const)
  test(`${what} ends on the other lane, level with its start, and looks back`, () => {
    const way = round(START, across, radius),
      end = way[way.length - 1];
    assert.ok(Math.abs(end.x) < 1e-6 && Math.abs(end.y - across) < 1e-6 && Math.abs(end.face - Math.PI) < 1e-6);
  });
test("the wheels never turn tighter than they can, and nothing jumps", () => {
  const way = round(START, 3.2, 4.6, 5);
  for (let k = 1; k < way.length; k += 1) {
    const a = way[k - 1],
      b = way[k],
      far = Math.hypot(b.x - a.x, b.y - a.y);
    assert.ok(far < 0.27);
    assert.ok(Math.abs(b.face - a.face) <= (far / 4.6) * 1.01 + 1e-9);
    assert.ok(Math.cos(Math.atan2(b.y - a.y, b.x - a.x) - (a.face + b.face) / 2) * b.way > 0.99);
  }
});
test("on a street of two lanes the rear axle stays within 2.6 m of the far lane", () =>
  assert.ok(Math.max(...round(START, 3.2, 4.6).map(({ y }) => y)) < 3.2 + 2.6));
test("it reverses first when the danger is ahead", () =>
  assert.ok(Math.min(...round(START, 3.2, 4.6, 5).map(({ x }) => x)) < -4.9));
test("it slows down before it changes from forward to back", () => {
  const way = round(START, 3.2, 4.6),
    turns = way.findIndex(({ way: w }) => w === -1);
  assert.ok(paceAt(way, turns - 1, 4, 4) < 1.6);
  assert.equal(paceAt(way, way.length - 3, 4, 4), 4);
});
