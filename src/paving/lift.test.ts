import assert from "node:assert/strict";
import { test } from "node:test";
import { liftAt, liftRule, plateOf, standing } from "./lift.ts";

const { high, ramp, fall } = liftRule;

test("the road lies at zero and the kerb and walk stand high", () => {
  assert.equal(liftAt(0.4, 2, 10), 0);
  assert.equal(liftAt(0.01, 2, 10), 0);
  assert.ok(Math.abs(liftAt(-0.075, 2, 10) - high) < 1e-9);
  assert.ok(Math.abs(liftAt(-2, 2, 10) - high) < 1e-9);
});

test("the kerb ramps down at a crossing and is flush at the crossing itself", () => {
  assert.equal(liftAt(-2, 2, 0), 0);
  const half = liftAt(-2, 2, ramp / 2),
    quarter = liftAt(-2, 2, ramp / 4);
  assert.ok(half > 0 && half < high);
  assert.ok(quarter > 0 && quarter < half);
  assert.ok(quarter + half < high);
  assert.ok(Math.abs(liftAt(-2, 2, ramp) - high) < 1e-9);
  assert.ok(Math.abs(liftAt(-2, 2, ramp * 3) - high) < 1e-9);
});

test("the walk ramps down over the fall where it meets lawn or a wall", () => {
  assert.equal(liftAt(-1, -fall, 10), 0);
  assert.equal(liftAt(-1, -fall * 2, 10), 0);
  assert.equal(liftAt(-1, 0, 10), high);
  const half = liftAt(-1, -fall / 2, 10);
  assert.ok(half > high * 0.4 && half < high);
});

test("height across a kerb line never jumps more than the kerb and is zero on the road and at crossings", () => {
  const road = (x: number) => x - 8.2,
    plate = plateOf(0, 0, 16, {
      road,
      walk: (x) => x - 4,
      crossing: (_, y) => y - 4,
    });
  for (let y = 0; y <= 16; y += 0.7) {
    let before = standing(plate, 3, y);
    for (let x = 3; x <= 12; x += 0.05) {
      const now = standing(plate, x, y);
      assert.ok(Math.abs(now - before) <= high + 1e-9);
      if (road(x) > 0.001) assert.equal(now, 0);
      if (y < 4) assert.equal(now, 0);
      before = now;
    }
  }
  assert.ok(Math.abs(standing(plate, 8, 12) - high) < 1e-6);
});
