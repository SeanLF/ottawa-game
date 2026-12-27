import assert from "node:assert/strict";
import { test } from "node:test";
import { drive, locked } from "./drive.ts";
import { type Motion, parked, rows, type Vehicle, type Wish } from "./move.ts";

const STEP = 1 / 120,
  idle: Wish = { ahead: 0, side: 0, go: 0, brake: 0, hurry: false, look: 0 };
const drove = (
    id: Vehicle,
    wish: Partial<Wish>,
    seconds: number,
    m = parked(),
  ): { m: Motion; way: number; turned: number } => {
    let way = 0,
      turned = 0;
    for (let t = 0; t < seconds; t += STEP) {
      const face = m.face;
      drive(rows[id].engine!, m, { ...idle, ...wish }, { slope: 0, most: Infinity }, STEP);
      way += Math.hypot(m.vx, m.vy) * STEP;
      turned += Math.atan2(Math.sin(m.face - face), Math.cos(m.face - face));
    }
    return { m, way, turned };
  },
  speed = (m: Motion) => Math.hypot(m.vx, m.vy),
  until = (id: Vehicle, wish: Partial<Wish>, to: (v: number) => boolean, m = parked()): number => {
    let t = 0;
    while (!to(speed(m)) && t < 60) {
      drove(id, wish, STEP, m);
      t += STEP;
    }
    return t;
  };
test("a car is at 100 km/h in five to eight seconds, a truck takes far longer, and both stop within a sane way", () => {
  const car = until("car", { go: 1 }, (v) => v > 27.8),
    truck = until("truck", { go: 1 }, (v) => v > 20);
  assert.ok(car > 4.5 && car < 8 && truck > car * 1.3, `${car} ${truck}`);
  const { way } = drove(
    "car",
    { brake: 1 },
    until("car", { brake: 1 }, (v) => v < 0.2, { ...parked(), vx: 27.8 }),
    { ...parked(), vx: 27.8 },
  );
  assert.ok(way > 14 && way < 28, String(way));
});
test("half the gas is half the push, with no step in between", () => {
  const at = [0.25, 0.5, 0.84, 0.86, 1].map((go) => speed(drove("car", { go }, 2).m));
  for (let k = 1; k < at.length; k += 1) assert.ok(at[k] > at[k - 1]);
  assert.ok(at[3] - at[2] < 0.5, String(at));
});
test("in town it takes a corner of a street, and a parking lot on full lock", () => {
  const radius = (v: number) => {
    const e = rows.car.engine!,
      m = { ...parked(), vx: v };
    let turned = 0,
      way = 0;
    for (let t = 0; t < 1.2; t += STEP) {
      const r = drove("car", { side: 1, go: 0.25 }, STEP, m);
      turned += r.turned;
      way += r.way;
    }
    assert.ok(locked(e, v) > 0);
    return way / Math.abs(turned);
  };
  assert.ok(radius(4) < 7 && radius(8) < 13 && radius(14) < 34, String([radius(4), radius(8), radius(14)]));
  assert.ok(drove("car", { side: 1, go: 0.4 }, 1).turned < 0, "right is right");
});
test("it does not turn on the spot, and it stands still when nobody drives", () => {
  assert.equal(drove("car", { side: 1 }, 2).turned, 0);
  assert.equal(speed(drove("car", {}, 40, { ...parked(), vx: 12 }).m), 0);
});
test("the hand brake lets the back slide out, and without it the tyres catch the car again", () => {
  const m = { ...parked(), vx: 17 },
    slid = drove("car", { side: 1, hand: true, go: 0.5 }, 0.8, m).m.drift,
    caught = drove("car", { go: 0.5 }, 1.5, m).m.drift;
  assert.ok(slid > 0.4 && caught < 0.1, `${slid} ${caught}`);
});
test("a drift goes on without the hand brake while he keeps the gas down and steers, and the car never spins round", () => {
  const m = { ...parked(), vx: 18 };
  drove("car", { side: 1, hand: true, go: 1 }, 0.5, m);
  let deepest = 0,
    least = 1;
  for (let k = 0; k < 24; k += 1) {
    drove("car", { side: 1, go: 1 }, 0.125, m);
    const nose = Math.abs(
      Math.atan2(Math.sin(m.face - Math.atan2(m.vy, m.vx)), Math.cos(m.face - Math.atan2(m.vy, m.vx))),
    );
    deepest = Math.max(deepest, nose);
    if (k > 2) least = Math.min(least, m.drift);
  }
  assert.ok(
    least > 0.25 && deepest > 0.35 && deepest < 1 && speed(m) > 9,
    `slides ${least}, nose ${deepest}, ${speed(m)} m/s`,
  );
  drove("car", { side: -1, go: 1 }, 0.45, m);
  drove("car", { go: 0.6 }, 1, m);
  assert.ok(m.drift < 0.12, `caught ${m.drift}`);
});
test("at 50 km/h he gets round the corner of a street, with half the gas down", () => {
  const m = { ...parked(), vx: 14 };
  let ahead = 0,
    turned = 0;
  while (Math.abs(turned) < Math.PI / 2 && ahead < 60) {
    turned += drove("car", { side: 1, go: 0.5 }, STEP, m).turned;
    ahead += m.vx * STEP;
  }
  assert.ok(ahead < 13 && m.drift < 0.15, `${ahead} m, slides ${m.drift}`);
});
