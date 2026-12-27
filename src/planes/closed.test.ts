import assert from "node:assert/strict";
import { test } from "node:test";
import { hallowed } from "./alone.ts";
import { back, CLOSED, LAND, turned } from "./closed.ts";
import { aloft, crafts, type Craft, type Helm, next, parked } from "./run.ts";

const DT = 1 / 60,
  wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** A pilot who wants to hit the Hill: he always looks at it, and goes down or stays level. */
const flown = (
  craft: Craft,
  from: number,
  far: number,
  lift: number,
  dives: number,
  hurry: boolean,
): { near: number; low: number; took: boolean } => {
  let x = CLOSED.x + Math.cos(from) * far,
    y = CLOSED.y + Math.sin(from) * far,
    run = aloft(from + Math.PI, lift, craft),
    near = Infinity,
    low = Infinity,
    took = false;
  for (let t = 0; t < 150; t += DT) {
    const at = Math.atan2(CLOSED.y - y, CLOSED.x - x),
      helm: Helm = { ahead: 1, side: 0, hurry, up: 0, tilt: run.lift < 60 ? 0.3 : -dives, look: at },
      own = turned({ x, y }, run, helm);
    took ||= own !== null;
    run = next(run, own ?? helm, DT).run;
    if (run.down) return { near, low, took };
    x += Math.cos(run.face) * Math.cos(run.pitch) * run.v * DT;
    y += Math.sin(run.face) * Math.cos(run.pitch) * run.v * DT;
    const off = Math.hypot(x - CLOSED.x, y - CLOSED.y);
    if (run.lift < CLOSED.high) near = Math.min(near, off);
    if (hallowed({ x, y })) low = Math.min(low, run.lift);
  }
  return { near, low, took };
};
test("nobody flies into the Hill or the War Memorial, however he tries", () => {
  for (const craft of Object.keys(crafts) as Craft[])
    for (const hurry of [false, true])
      for (const lift of [90, 300, 640, 900, 1400])
        for (const dives of [0, 0.35, 1.2])
          for (const from of [0, 1.1, 2.6, 4.4]) {
            const { low, near, took } = flown(craft, from, 5200, lift, dives, hurry);
            assert.ok(
              low > CLOSED.high - 25,
              `${craft} ${lift} m, dives ${dives}: ${low.toFixed(0)} m over the Hill, ${near.toFixed(0)} m from it`,
            );
            assert.ok(took || lift > 600);
          }
});
test("away from it and on the ground he has the stick", () => {
  const helm: Helm = { ahead: 1, side: 0, hurry: true, up: 0, tilt: 0, look: 0 };
  assert.equal(turned({ x: 5000, y: 387 }, aloft(0, 200), helm), null);
  assert.equal(turned({ x: 1300, y: 387 }, aloft(0, 200), helm), null, "it flies away from it");
  assert.equal(turned({ x: 0, y: 387 }, parked(0), helm), null);
  assert.equal(turned({ x: 0, y: 387 }, aloft(0, 900), helm), null, "high over it");
});
test("if he is inside after all, it climbs and leaves", () => {
  let run = aloft(2, 120, "heavy"),
    x = CLOSED.x + 300,
    y = CLOSED.y,
    t = 0;
  for (; t < 90 && Math.hypot(x - CLOSED.x, y - CLOSED.y) < CLOSED.far && run.lift < CLOSED.high; t += DT) {
    const helm: Helm = {
      ahead: 0,
      side: 0,
      hurry: false,
      up: 0,
      tilt: -0.5,
      look: wrap(Math.atan2(CLOSED.y - y, CLOSED.x - x)),
    };
    run = next(run, turned({ x, y }, run, helm) ?? helm, DT).run;
    x += Math.cos(run.face) * run.v * DT;
    y += Math.sin(run.face) * run.v * DT;
  }
  assert.ok(t < 60, `${t} s`);
});
test("nobody flies off the land that is drawn", () => {
  for (const craft of Object.keys(crafts) as Craft[])
    for (const [fx, fy] of [
      [1, 0],
      [-1, 0.3],
      [0.2, 1],
      [0.7, -0.7],
    ]) {
      const face = Math.atan2(fy, fx);
      let run = aloft(face, 900, craft),
        x = fx * 14000,
        y = fy * 11000;
      for (let t = 0; t < 200; t += DT) {
        const helm: Helm = { ahead: 1, side: 0, hurry: true, up: 0, tilt: 0, look: face };
        run = next(run, back({ x, y }, run, helm) ?? helm, DT).run;
        x += Math.cos(run.face) * run.v * DT;
        y += Math.sin(run.face) * run.v * DT;
        assert.ok(
          x > LAND.west + 1500 && x < LAND.east - 1500 && y > LAND.south + 1500 && y < LAND.north - 1500,
          `${craft} at ${x.toFixed(0)}, ${y.toFixed(0)}`,
        );
      }
    }
});
