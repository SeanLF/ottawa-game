import assert from "node:assert/strict";
import { test } from "node:test";
import { parked } from "../player/move.ts";
import { type Buoy, warmed, windAt } from "./balloon-physics.ts";
import { flown, flyers, paceAt } from "./flight-physics.ts";

const b: Buoy = flyers.balloon.buoy ?? assert.fail("the balloon hangs under nothing");
const goes = (asks: number, over: number, seconds: number, fps = 60) => {
  let v = 0,
    worst = 0;
  for (let t = 0; t < seconds; t += 1 / fps) {
    v = warmed(b, v, asks, over, 1 / fps);
    over = Math.max(0, over + v / fps);
    if (over < 0.05) worst = Math.min(worst, v);
  }
  return { v, over, worst };
};
test("the fire answers late, and never lifts it faster than it can", () => {
  assert.ok(goes(1, 0, 0.3).v < b.up * 0.3);
  assert.ok(goes(1, 0, 20).v > b.up * 0.98 && goes(1, 0, 20).v <= b.up);
});
test("it comes down softly at any frame rate", () => {
  for (const fps of [30, 60, 120]) {
    const { over, worst } = goes(-1, 60, 60, fps);
    assert.ok(over === 0 && worst > -0.6, `${fps} ${worst}`);
  }
});
test("without fire it stays at its height", () => assert.equal(goes(0, 50, 10).over, 50));
test("no wind at the street, and another way at every height", () => {
  assert.equal(Math.hypot(...windAt(b, 1, 0)), 0);
  const [a, c] = [windAt(b, 60, 0), windAt(b, 160, 0)];
  assert.ok(Math.abs(Math.hypot(...a) - b.wind) < 1e-9 && a[0] * c[0] + a[1] * c[1] < 0);
});
test("left alone it goes with the wind, and against the wind he hardly gets on", () => {
  const speed = (ahead: number) => {
    const m = parked(0);
    for (let t = 0; t < 30; t += 1 / 60)
      flown(
        flyers.balloon,
        m,
        { ahead, side: 0, go: 0, brake: 0, hurry: false, look: 0 },
        { lift: 60, tilt: 0, pace: paceAt(60, false, 0), wind: [-b.wind, 0] },
        1 / 60,
      );
    return m.vx;
  };
  assert.ok(Math.abs(speed(0) + b.wind) < 0.05);
  assert.ok(speed(1) > speed(0) && speed(1) < 1);
});
