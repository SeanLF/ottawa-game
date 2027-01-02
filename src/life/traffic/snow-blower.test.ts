import assert from "node:assert/strict";
import { test } from "node:test";
import { flight, type Gear, geared, type Landing, LIFTS, lever, still, throwTo } from "./snow-blower.ts";

const run = (from: Gear, seconds: number, v: number, spin: number, works = true) => {
  let g = from;
  for (let k = 0; k < seconds * 60; k += 1)
    g = geared(g, { ahead: v / 60, turn: spin / 60, gauge: 0.92, works, dt: 1 / 60 });
  return g;
};
test("a belt runs exactly as far as the machine drives", () => {
  const g = run(still(), 10, 1.7, 0);
  assert.ok(Math.abs(g.left - 17) < 1e-9 && Math.abs(g.right - 17) < 1e-9);
});
test("in a curve to the left the right belt runs further, by the angle times the gauge, and on the spot they run against each other", () => {
  const g = run(still(), 4, 1.2, 0.5),
    spot = run(still(), 2, 0, 1);
  assert.ok(Math.abs(g.right - g.left - 4 * 0.5 * 0.92) < 1e-9 && Math.abs((g.left + g.right) / 2 - 4.8) < 1e-9);
  assert.ok(spot.right > 0 && Math.abs(spot.left + spot.right) < 1e-9);
});
test("nothing turns on a machine that stands, its blade comes up and no more snow flies", () => {
  const down = run(still(), LIFTS + 0.1, 1, 0),
    up = run(down, LIFTS + 0.1, 0, 0, false);
  assert.equal(down.lift, 0);
  assert.deepEqual(up, { ...down, lift: 1, flow: 0 });
});
test("lamp, blade and chute share a number without touching each other, and it survives the graphics card", () => {
  for (const b of [false, true])
    for (const lift of [0, 0.37, 1])
      for (const chute of [0, 0.62, 1]) {
        const w = lever(b, lift, chute);
        assert.equal(Math.fround(w), w);
        assert.equal(w % 10, b ? 1 : 0);
        assert.equal(Math.floor((w % 2000) / 10), Math.round(lift * 100));
        assert.equal(Math.floor(w / 2000), Math.round(chute * 100));
      }
});
const land = (is: Partial<Landing> = {}): Landing => ({ shut: false, people: false, road: false, ...is });
test("a blower throws towards the road, never at a wall or at somebody, and waits when it can do neither", () => {
  assert.deepEqual(throwTo([land(), land({ road: true })], 0), { aim: 1, clear: true });
  assert.deepEqual(throwTo([land({ shut: true }), land()], 0), { aim: 1, clear: true });
  assert.deepEqual(throwTo([land({ road: true, people: true }), land()], 0), { aim: 1, clear: true });
  assert.equal(throwTo([land({ shut: true }), land({ people: true })], 0).clear, false);
  assert.equal(throwTo([land({ shut: true }), land({ shut: true })], 1).clear, false);
});
test("a blower does not swing its chute without a reason", () => {
  for (const now of [0, 1]) assert.equal(throwTo([land(), land()], now).aim, now);
});
test("a grain thrown straight up from the ground comes down after twice its climb, one that is dropped falls freely", () => {
  assert.ok(Math.abs(flight(0, 4.9) - 1) < 1e-9);
  assert.ok(Math.abs(flight(4.9, 0) - 1) < 1e-9);
});
