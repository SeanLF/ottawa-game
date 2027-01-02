import assert from "node:assert/strict";
import { test } from "node:test";
import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { parked, roll, rowOn, type Wish } from "../player/move.ts";
import { act, shaky, shove } from "./push-stroke.ts";

const none: Wish = { ahead: 0, side: 0, go: 0, brake: 0, hurry: false, look: 0 },
  flat = { slope: 0, most: Infinity },
  ice = rowOn("skates", "ice"),
  paved = rowOn("inline", "smooth"),
  { stroke } = ice;
if (!stroke) throw new Error("skates have a stroke");
const ridden = (row: typeof ice, seconds: number, wish: Partial<Wish>, m: Motion = parked()): Motion => {
  for (let t = 0; t < seconds; t += 1 / 60) roll(row, m, { ...none, ...wish }, flat, 1 / 60);
  return m;
};
const speed = (m: Motion) => Math.hypot(m.vx, m.vy);

test("two pushes in a stride, and as strong over the whole stride as the row says", () => {
  const all = Array.from({ length: 400 }, (_, k) => shove(k / 400));
  assert.ok(Math.abs(all.reduce((a, b) => a + b, 0) / 400 - 1) < 0.01);
  assert.ok(shove(0.48) > 2 && shove(0.98) > 2 && shove(0.23) < 0.6);
});
test("after ten seconds of glide the ice has kept most of the speed, and more than the paving", () => {
  const start = speed(ridden(ice, 12, { go: 1 })),
    left = speed(ridden(ice, 10, {}, ridden(ice, 12, { go: 1 }))) / start,
    wheels = speed(ridden(paved, 10, {}, ridden(paved, 12, { go: 1 }))) / speed(ridden(paved, 12, { go: 1 }));
  assert.ok(left > 0.6, `${left}`);
  assert.ok(wheels < left, `${wheels}`);
});
test("a hockey stop from full speed takes under two seconds and turns the skates across the way", () => {
  const m = ridden(ice, 12, { go: 1 });
  ridden(ice, 0.4, { brake: 1 }, m);
  assert.ok(m.stop > 0.9);
  ridden(ice, 0.9, { brake: 1 }, m);
  assert.ok(m.vx < 0.1, `${m.vx}`);
});
test("what he does follows from speed, push and brake", () => {
  const is = (speed: number, going: boolean, stop: number, on: boolean) => act({ speed, going, stop, ice: on }, stroke);
  assert.deepEqual(
    [
      is(0, false, 0, true),
      is(1, false, 0, true),
      is(5, false, 0, true),
      is(5, true, 0, true),
      is(5, false, 1, true),
      is(5, false, 1, false),
    ],
    ["stand", "wobble", "glide", "skate", "stop", "heel"],
  );
  assert.ok(shaky(stroke, 0.5) > shaky(stroke, 1.2) && shaky(stroke, 3) === 0);
});
