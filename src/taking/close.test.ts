import assert from "node:assert/strict";
import { test } from "node:test";
import { misses, type Moving } from "./close.ts";

const him = (more: Partial<Moving> = {}): Moving => ({
  x: 0,
  y: 0,
  z: 0,
  dx: 1,
  dy: 0,
  v: 0,
  front: 0.3,
  rear: -0.3,
  wide: 0.6,
  ...more,
});
const car = (more: Partial<Moving> = {}): Moving => ({
  x: -10,
  y: 0,
  z: 0,
  dx: 1,
  dy: 0,
  v: 14,
  front: 2.2,
  rear: -2.2,
  wide: 1.8,
  ...more,
});
/** Lets it drive for a second and says whether he was missed by it. */
const drives = (me: Moving, o: Moving, sort: "foot" | "ride" = "foot"): boolean => {
  const eyes = misses();
  let close = false;
  for (let k = 0; k < 60; k += 1) {
    for (const b of [me, o]) {
      b.x += (b.dx * b.v) / 60;
      b.y += (b.dy * b.v) / 60;
    }
    if (eyes.step(me, [o], sort) !== null) close = true;
  }
  return close;
};
test("a car that races past his elbow is a near miss, one in the next lane or a slow one is none", () => {
  assert.ok(drives(him(), car({ y: 1.6 })));
  assert.ok(drives(him(), car({ y: -1.6 })));
  assert.ok(!drives(him(), car({ y: 3.6 })));
  assert.ok(!drives(him(), car({ y: 1.6, v: 6 })));
});
test("what goes through him is a hit, not a miss", () => {
  assert.ok(!drives(him(), car({ y: 0.4 })));
});
test("two cars count when they come at each other fast and nearly touch", () => {
  const own = (): Moving => him({ x: -8, v: 16, front: 2.2, rear: -2.2, wide: 1.8 });
  assert.ok(drives(own(), car({ x: 8, y: 2.1, dx: -1 }), "ride"));
  assert.ok(!drives(own(), car({ x: 8, y: 3.4, dx: -1 }), "ride"));
  assert.ok(!drives(own(), car({ x: -2, y: 2.1, v: 10 }), "ride"));
});
test("a car on the bridge above him is no near miss", () => {
  assert.ok(!drives(him(), car({ y: 1.6, z: 6 })));
});
