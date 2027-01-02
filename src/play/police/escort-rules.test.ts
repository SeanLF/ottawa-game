import assert from "node:assert/strict";
import { test } from "node:test";
import { callOf, homes, type Walk, walked } from "./escort-rules.ts";
import { halts, jumps, type Rolling, struck } from "./vehicle-hit.ts";

test("nobody comes when nobody saw it", () => {
  assert.equal(walked(null, { t: 0, far: null, asks: "motor" }), null);
  assert.equal(walked(null, { t: 0, far: homes.sees + 1, asks: "motor" }), null);
});
test("he walks up, takes the hand, rings the parents, and leaves the child in peace for a while", () => {
  let now: Walk = walked(null, { t: 0, far: 20, asks: "motor" }),
    t = 0;
  const does = [now?.does];
  for (; t < 60; t += 0.1) {
    now = walked(now, { t, far: Math.max(0.4, 20 - t * homes.pace), asks: null });
    if (now?.does !== does.at(-1)) does.push(now?.does);
  }
  assert.deepEqual(does, ["comes", "leads", "calls", "rests", undefined]);
});
test("he lets a child be that runs away from him", () => {
  let now: Walk = walked(null, { t: 0, far: 10, asks: "any" });
  for (let t = 0; t < homes.loses + 1; t += 0.5) now = walked(now, { t, far: 30, asks: null });
  assert.equal(now, null);
});
test("nobody jokes at the War Memorial, and nobody rings in the 1890s", () => {
  assert.ok(!callOf("solemn", "old", 0.9).includes('"'));
  assert.ok(!/phone/i.test(callOf("motor", "old", 0.4)));
});
const car = (v: number, x = 0): Rolling => ({ x, y: 0, z: 0, dx: 1, dy: 0, front: 2.2, rear: -2.2, wide: 1.8, v });
test("a car never gets as far as a child, however late the child steps before it", () => {
  for (const v of [4, 9, 14, 20])
    for (const at of [2.7, 4, 7, 12, 25])
      for (const side of [-0.9, 0, 0.7]) {
        const b = car(v),
          him = { x: at, y: side, vx: 0, vy: 0 };
        for (let t = 0; t < 4; t += 1 / 30) {
          if (halts(b, him)) b.v = 0;
          assert.equal(struck(b, him), null, `${v} m/s at ${at}`);
          b.x += b.v / 30;
        }
      }
});
test("what passes on the other lane does not stop for it", () => {
  assert.equal(halts(car(12), { x: 6, y: 3.2 }), false);
  assert.equal(halts(car(12), { x: -9, y: 0 }), false);
});
test("beside a train that cannot stop there is a place on each side", () => {
  const b = { ...car(15), front: 14, rear: -14, wide: 2.6 };
  for (const y of [-1, 0.2, 1.1])
    for (const to of jumps(b, { x: 5, y })) assert.equal(struck(b, { ...to, vx: 0, vy: 0 }), null);
});
