import assert from "node:assert/strict";
import { test } from "node:test";
import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { parked, roll, rowOn, STEP } from "../player/move.ts";
import { idle, whipped } from "./dogsled-urging.ts";

const after = (steps: [ahead: number, seconds: number][]): boolean => {
  let now = idle;
  for (const [ahead, s] of steps) for (let t = 0; t < s; t += 0.02) now = whipped(now, ahead, 0.02);
  return now.on;
};
test("forward twice whips the horse up, once does not, and letting go ends it", () => {
  assert.equal(
    after([
      [1, 0.1],
      [0, 0.15],
      [1, 1],
    ]),
    true,
  );
  assert.equal(after([[1, 3]]), false);
  assert.equal(
    after([
      [1, 0.1],
      [0, 0.8],
      [1, 1],
    ]),
    false,
  );
  assert.equal(
    after([
      [1, 0.1],
      [0, 0.15],
      [1, 5],
      [0, 0.6],
      [1, 1],
    ]),
    false,
  );
  assert.equal(
    after([
      [1, 2],
      [0, 0.1],
      [1, 2],
    ]),
    true,
  );
});
const drives = (model: string, seconds: number, slope = 0, hurry = false): Motion => {
  const m = parked();
  for (let t = 0; t < seconds; t += STEP)
    roll(
      rowOn("carriage", null, model),
      m,
      { ahead: 1, side: 0, go: 1, brake: 0, hurry, look: 0 },
      { slope, most: Infinity },
      STEP,
    );
  return m;
};
test("every cart is at 15 km/h within 2.5 seconds, the lumber wagon last, the buggy first", () => {
  const at = ["buggy", "cab", "cart", "delivery", "dray", "dray-snow"].map((model) => {
    let t = 0;
    while (drives(model, t).vx < 15 / 3.6 && t < 6) t += 0.05;
    return t;
  });
  for (const t of at) assert.ok(t <= 2.5, at.join());
  assert.ok(at[0] < at[4] - 0.5);
  assert.equal(at[4], at[5]);
});
test("whipped up it gallops, and no slope stops it", () => {
  for (const model of ["buggy", "cab", "cart", "delivery", "dray"]) {
    assert.ok(drives(model, 5, 0, true).vx > 6, model);
    assert.ok(drives(model, 4, 0.25).vx > 2.6, model);
  }
});
