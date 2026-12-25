import assert from "node:assert/strict";
import { test } from "node:test";
import { type Gear, geared, LIFTS, lever, still } from "./crawler.ts";

const run = (from: Gear, seconds: number, v: number, spin: number, works = true) => { let g = from; for (let k = 0; k < seconds * 60; k += 1) g = geared(g, { ahead: v / 60, turn: spin / 60, gauge: 0.92, works, dt: 1 / 60 }); return g; };
test("a belt runs exactly as far as the machine drives", () => {
  const g = run(still(), 10, 1.7, 0);
  assert.ok(Math.abs(g.left - 17) < 1e-9 && Math.abs(g.right - 17) < 1e-9);
});
test("in a curve to the left the right belt runs further, by the angle times the gauge, and on the spot they run against each other", () => {
  const g = run(still(), 4, 1.2, 0.5), spot = run(still(), 2, 0, 1);
  assert.ok(Math.abs(g.right - g.left - 4 * 0.5 * 0.92) < 1e-9 && Math.abs((g.left + g.right) / 2 - 4.8) < 1e-9);
  assert.ok(spot.right > 0 && Math.abs(spot.left + spot.right) < 1e-9);
});
test("nothing turns on a machine that stands, and its blade comes up", () => {
  const down = run(still(), LIFTS + 0.1, 1, 0), up = run(down, LIFTS + 0.1, 0, 0, false);
  assert.equal(down.lift, 0);
  assert.deepEqual(up, { ...down, lift: 1 });
});
test("the lamp and the blade share a number without touching each other", () => {
  for (const b of [false, true]) for (const lift of [0, 0.37, 1]) { const w = lever(b, lift); assert.equal(w % 10, b ? 1 : 0); assert.equal(Math.floor(w / 10), Math.round(lift * 100)); }
});
