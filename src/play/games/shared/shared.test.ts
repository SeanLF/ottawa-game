import assert from "node:assert/strict";
import { test } from "node:test";
import { leads } from "./level-routes.ts";
import { called, exposure, type Guard, type Him, hears, posted, sees, watches } from "./police-senses.ts";

const ROUND = {
    level: 0,
    path: [
      [0, 0],
      [10, 0],
    ] as [number, number][],
  },
  gone: Him = { x: 500, y: 500, z: 0, level: 0, speed: 0, low: 0, jumps: false };
const passes = (g: Guard, him: Him, seconds: number, from = 0, clear = () => true): Guard => {
  for (let t = 0; t < seconds; t += 0.05) g = watches(g, him, from + t, 0.05, clear);
  return g;
};

test("a guard gets sure of him in the light, faster the closer he is, and beside the light only close by", () => {
  assert.ok(sees(10, 0, 0, 0) > 0 && sees(2, 0, 0, 0) > sees(10, 0, 0, 0));
  for (const [dx, dy, low] of [
    [10, 0, 1],
    [10, 4, 0],
    [-2, 0, 0],
    [3, 3, 1],
  ] as const)
    assert.equal(sees(dx, dy, 0, low), 0, `${dx} ${dy} ${low}`);
  assert.ok(sees(3, 3, 0, 0) > 0, "he passes close beside the light");
  assert.ok(exposure(0.5, 0.5, 0) < 0.5 && exposure(0.5, 0.5, 0) > 0, "he does not forget him at once");
});
test("guards hear him run and walk behind them, and not when he is low", () => {
  assert.deepEqual(
    [
      hears(10, 9, 0, false),
      hears(10, 4, 0, false),
      hears(4, 4, 0, false),
      hears(4, 4, 1, false),
      hears(2, 0, 0, false),
    ],
    [true, false, true, false, false],
  );
});
test("a guard goes his round, for ever", () => {
  const xs = Array.from({ length: 5 }, (_, k) => passes(posted(ROUND, 0), gone, 7.5 * k).x);
  assert.ok(xs[0] < 1 && xs[1] > 8 && xs[2] < 5 && xs.every((x) => x > -1 && x < 11), String(xs));
});
test("who runs up behind a guard is had by him, who creeps up is not", () => {
  const behind = { x: -4, y: 0, z: 0, level: 0, jumps: false };
  assert.equal(passes(posted(ROUND, 0), { ...behind, speed: 9, low: 0 }, 3).sure, 1);
  assert.equal(passes(posted(ROUND, 0), { ...behind, speed: 2, low: 1 }, 3).sure, 0);
});
test("nobody is seen or heard on another floor, or seen through a wall", () => {
  const near = { x: 3, y: 0, z: 0, level: 0, speed: 0, low: 0, jumps: false };
  assert.equal(passes(posted(ROUND, 0), near, 1).sure, 1);
  assert.equal(passes(posted(ROUND, 0), { ...near, z: 5, level: 1, speed: 9 }, 1).sure, 0);
  assert.equal(passes(posted(ROUND, 0), near, 1, 0, () => false).sure, 0);
});
test("a noise draws a guard there, and then he goes back to his round", () => {
  const at = passes(called(posted(ROUND, 0), { x: 0, y: 8, z: 0, level: 0 }, 0), gone, 5);
  assert.ok(Math.hypot(at.x, at.y - 8) < 0.5);
  assert.ok(Math.abs(passes(at, gone, 14, 5).y) < 0.3);
});
test("the way to another floor leads to the escalator that makes it shortest", () => {
  const rises = [
    { levels: [0, 1], low: [10, 0], high: [14, 0] },
    { levels: [0, 1], low: [90, 0], high: [94, 0] },
    { levels: [1, 2], low: [100, 0], high: [104, 0] },
  ] as const;
  assert.deepEqual(leads({ x: 0, y: 0, level: 0 }, { x: 20, y: 5, level: 1 }, rises), { x: 10, y: 0, up: true });
  assert.deepEqual(leads({ x: 80, y: 0, level: 0 }, { x: 110, y: 0, level: 2 }, rises), { x: 90, y: 0, up: true });
  assert.deepEqual(leads({ x: 20, y: 0, level: 1 }, { x: 0, y: 0, level: 0 }, rises), { x: 14, y: 0, up: false });
  assert.deepEqual(leads({ x: 0, y: 0, level: 0 }, { x: 5, y: 5, level: 0 }, rises), { x: 5, y: 5, up: null });
});
