import assert from "node:assert/strict";
import { test } from "node:test";
import { closed, passing, type Track, track, veer } from "./veer.ts";

const DT = 1 / 30,
  PACE = 2.6;
const run = (blocked: (x: number, y: number) => boolean, seconds: number, own = 3) => {
  let x = 0,
    y = 0,
    way: Track | undefined,
    turned = 0,
    shut = 0;
  for (let t = 1; t < 1 + seconds; t += DT) {
    way = track(way, x, y, t, own);
    const a = veer(way, t),
      nx = x + Math.cos(a) * PACE * DT,
      ny = y + Math.sin(a) * PACE * DT;
    if (a) turned += 1;
    if (closed(way, t)) shut += 1;
    if (!blocked(nx, ny)) {
      x = nx;
      y = ny;
    }
  }
  return { x, y, turned, shut };
};
test("somebody with a free way runs straight on", () => {
  const { x, y, turned } = run(() => false, 4);
  assert.ok(x > 10 && y === 0 && turned === 0);
});
test("somebody behind a planter gets round it within a few seconds, whichever side is closed", () => {
  const planter = (x: number, y: number) => x > 1 && x < 2 && Math.abs(y) < 1;
  assert.ok(run(planter, 5).x > 3);
  assert.ok(run((x, y) => planter(x, y) || (y > 0.4 && x < 2), 8, 3).x > 3);
  assert.ok(run((x, y) => planter(x, y) || (y < -0.4 && x < 2), 8, 4).x > 3);
});
test("a way that ends at a wall is called closed, a planter on the way is not", () => {
  assert.ok(run((x) => x > 1, 8).shut >= 1);
  assert.equal(run((x, y) => x > 1 && x < 2 && Math.abs(y) < 1, 8).shut, 0);
});
test("after a closed way somebody gets out past what they flee from, instead of turning back to the wall", () => {
  const wall = 1,
    zombie = -6;
  let x = 0,
    forth = 1,
    way: Track | undefined,
    far = 0;
  for (let t = 1; t < 20; t += DT) {
    way = track(way, x, 0, t, 3);
    if (closed(way, t)) forth = -forth;
    if (!passing(way, t) && (zombie - x) * forth > 0) forth = -forth;
    const nx = x + Math.cos(veer(way, t)) * forth * PACE * DT;
    if (nx < wall) x = nx;
    far = Math.min(far, x);
  }
  assert.ok(far < zombie, far.toFixed(1));
});
