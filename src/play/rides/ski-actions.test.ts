import assert from "node:assert/strict";
import { test } from "node:test";
import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { parked, roll, rows } from "../player/move.ts";
import { act, between, type Gear } from "./ski-actions.ts";

const row = rows.skis,
  ridden = (slope: number, seconds: number, go: number): Motion => {
    const m = parked();
    for (let t = 0; t < seconds; t += 1 / 60)
      roll(row, m, { ahead: go, side: 0, go, brake: 0, hurry: false, look: 0 }, { slope, most: Infinity }, 1 / 60);
    return m;
  };
test("uphill it is slow work, downhill the skis run by themselves and faster than on the flat", () => {
  const flat = ridden(0, 20, 1).vx,
    climb = ridden(0.12, 20, 1).vx,
    fall = ridden(-0.1, 20, 0).vx;
  assert.ok(climb > 0.6 && climb < flat * 0.75, `${climb} ${flat}`);
  assert.ok(fall > flat * 1.5, `${fall}`);
});
test("the slope decides between stride, herringbone and tuck", () => {
  const is = (speed: number, going: boolean, stop: number, slope: number) => act({ speed, going, stop, slope });
  assert.deepEqual(
    [
      is(0, false, 0, 0),
      is(3, true, 0, 0),
      is(1, true, 0, 0.12),
      is(7, false, 0, -0.1),
      is(2, false, 0, 0),
      is(5, false, 1, -0.1),
    ],
    ["stand", "stride", "climb", "down", "glide", "plough"],
  );
});
test("between two frames ski and pole are between, and the last frame leads to the first", () => {
  const at = (v: number) => [v, v, v, v, v, v, v, v, v, v, v] as unknown as Gear,
    rows = [
      [at(0), at(0)],
      [at(1), at(1)],
    ] as [Gear, Gear][],
    one = Array.from({ length: 11 }, () => 0);
  between(rows, [0, 2], 1.5, 0, one, 1);
  assert.ok(one.every((v) => Math.abs(v - 0.5) < 1e-9));
});
