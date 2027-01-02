import assert from "node:assert/strict";
import { test } from "node:test";
import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { parked, roll, rows, STEP, type Vehicle, vehicles } from "../player/move.ts";
import { knocked } from "./collision-bounce.ts";

const none = { ahead: 0, side: 0, go: 0, brake: 0, hurry: false, look: 0 },
  flat = { slope: 0, most: Infinity },
  WALL = 10;
const against = (ride: Vehicle, speed: number, seconds: number, go = 1) => {
  const m: Motion = { ...parked(), vx: speed },
    row = rows[ride],
    back: number[] = [];
  let x = WALL - 0.01,
    hits = 0,
    least = x,
    fell = false;
  for (let k = 0; k < seconds / STEP; k += 1) {
    roll(row, m, { ...none, go }, flat, STEP);
    x += m.vx * STEP;
    if (x > WALL) {
      x = WALL;
      if (knocked(row.knock, m, -1, 0, row.limit?.down)) hits += 1;
    }
    least = Math.min(least, x);
    fell ||= m.down > 0;
    back.push(m.vx);
  }
  return { m, x, hits, away: WALL - least, fell, back };
};
for (const ride of vehicles)
  test(`the ${ride} never goes through a wall, and with the throttle held it comes to rest there`, () => {
    const { x, hits, m } = against(ride, 9, 20);
    assert.ok(x <= WALL && hits >= 1 && hits < 12, `${hits} hits`);
    assert.ok(Math.abs(m.vx) < 2 && WALL - x < 1, `${m.vx.toFixed(2)} m/s at ${(WALL - x).toFixed(2)} m`);
  });
test("the harder the hit, the further back and the longer dazed; at a walk nothing happens", () => {
  const [walk, trot, fast] = [1.2, 5, 11].map((v) => against("bike", v, 1.5, 0));
  assert.equal(walk.hits, 0);
  assert.ok(
    walk.away < 0.05 && trot.away > 0.2 && fast.away > trot.away * 1.5,
    [walk, trot, fast].map((o) => o.away.toFixed(2)).join(" "),
  );
});
test("the monowheel throws you off at a wall, the horse only refuses", () => {
  assert.ok(against("monowheel", 9, 1).fell && !against("monowheel", 3, 1).fell);
  const { away, fell } = against("horse", 9, 1.5, 0);
  assert.ok(!fell && away < 0.6, `${away.toFixed(2)} m`);
});
test("a graze along a wall keeps most of the speed", () => {
  const m = { ...parked(), vx: 9, vy: 1 };
  assert.equal(knocked(rows.bike.knock, m, 0, -1), 0);
  assert.deepEqual([m.vx, m.vy, m.jolt], [9, 0, 0]);
});
test("whoever lies on the ground is not knocked down again", () => {
  const m = { ...parked(), vx: 6, down: 2 };
  assert.equal(knocked(rows.monowheel.knock, m, -1, 0, 3.3), 0);
  assert.equal(m.down, 2);
});
