import assert from "node:assert/strict";
import { test } from "node:test";
import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import {
  crowdPace,
  helped,
  type Lie,
  parked,
  type Ride,
  roll,
  rows,
  STEP,
  steps,
  strain,
  vehicles,
  type Wish,
  walk,
} from "./move.ts";
import shots from "./shots.json" with { type: "json" };

const none: Wish = { ahead: 0, side: 0, go: 0, brake: 0, hurry: false, look: 0 },
  flat: Lie = { slope: 0, most: Infinity };
type Script = (t: number) => Partial<Wish>;
const drive = (ride: Ride, script: Script, seconds: number, fps: number, lie: (x: number) => Lie = () => flat) => {
  const m: Motion = parked();
  let x = 0,
    y = 0,
    most = 0;
  for (let f = 0; f < Math.round(seconds * fps); f += 1) {
    const n = steps(1 / fps, Math.hypot(m.vx, m.vy)),
      h = 1 / fps / n,
      w = { ...none, ...script(f / fps) };
    for (let k = 0; k < n; k += 1) {
      if (ride === "walk") walk(rows.walk, m, w, w.hurry ? rows.walk.hurry : rows.walk.cruise, true, h);
      else roll(rows[ride], m, w, lie(x), h);
      x += m.vx * h;
      y += m.vy * h;
    }
    most = Math.max(most, Math.hypot(m.vx, m.vy));
  }
  return { x, y, face: m.face, lean: m.lean, v: Math.hypot(m.vx, m.vy), most };
};
const course: Script = (t) => ({
  ahead: t < 6 ? 1 : 0,
  go: t < 6 ? 1 : 0,
  side: t >= 2 && t < 4 ? 0.8 : t >= 4 && t < 5 ? -1 : 0,
  hurry: t >= 3,
  brake: t >= 8 ? 1 : 0,
});
for (const ride of ["walk", ...vehicles] as const)
  test(`the ${ride} goes the same way at 30, 60 and 120 frames a second`, () => {
    const [a, b, c] = [30, 60, 120].map((fps) => drive(ride, course, 10, fps));
    for (const o of [a, b]) {
      assert.ok(Math.hypot(o.x - c.x, o.y - c.y) < 0.02, `ends ${Math.hypot(o.x - c.x, o.y - c.y).toFixed(3)} m apart`);
      assert.ok(Math.abs(o.v - c.v) < 0.01);
    }
  });
test("odd frame times change the way by less than a step of a shoe", () => {
  const even = drive("board", course, 10, 120),
    odd = drive("board", course, 10, 50);
  assert.ok(
    Math.hypot(even.x - odd.x, even.y - odd.y) < 0.3,
    `${Math.hypot(even.x - odd.x, even.y - odd.y).toFixed(3)} m`,
  );
});
test("each way of travelling is faster than the one before", () => {
  const top = (ride: "walk" | "bike" | "board", hurry: boolean) =>
    drive(ride, () => ({ ahead: 1, go: 1, hurry }), 20, 60).v;
  assert.ok(top("walk", false) < top("bike", false) && top("bike", false) < top("board", false));
  assert.ok(top("walk", true) < top("bike", true) && top("bike", true) < top("board", true));
  for (const ride of ["bike", "board"] as const)
    for (const hurry of [false, true])
      assert.ok(top(ride, hurry) <= (hurry ? rows[ride].hurry : rows[ride].cruise) + 0.1);
});
test("a bike coasts on, a brake stops it within a few metres and it does not roll back by itself", () => {
  const coast = drive("bike", (t) => ({ go: t < 6 ? 1 : 0 }), 12, 60),
    stop = drive("bike", (t) => ({ go: t < 6 ? 1 : 0, brake: t >= 6 && t < 7.4 ? 1 : 0 }), 12, 60),
    before = drive("bike", () => ({ go: 1 }), 6, 60);
  assert.ok(coast.v > 3.5, `coasts at ${coast.v.toFixed(1)}`);
  assert.ok(stop.x - before.x < 5.5, `brakes over ${(stop.x - before.x).toFixed(1)} m`);
  assert.ok(stop.v < 0.05);
});
test("a bike leans into the turn and turns that way, wider when it is faster", () => {
  const right = drive("bike", (t) => ({ go: 1, side: t > 5 ? 1 : 0 }), 6, 60),
    fast = drive("bike", (t) => ({ go: 1, hurry: true, side: t > 8 ? 1 : 0 }), 9, 60);
  assert.ok(right.lean > 0.2 && right.face < -0.3, `lean ${right.lean.toFixed(2)} face ${right.face.toFixed(2)}`);
  assert.ok(Math.abs(fast.face) < Math.abs(right.face));
});
test("a motorcycle is at 100 km/h in about four seconds, leans to 45 degrees, and the hand brake lets its back come round", () => {
  let hundred = 0;
  for (let t = 0.5; !hundred && t < 9; t += 0.1)
    if (drive("motorcycle", () => ({ go: 1, hurry: true }), t, 60).v > 100 / 3.6) hundred = t;
  assert.ok(hundred > 3 && hundred < 5, `${hundred.toFixed(1)} s`);
  const top = drive("motorcycle", () => ({ go: 1, hurry: true }), 30, 60).v,
    bend = (hand: boolean) => {
      const m: Motion = { ...parked(), vx: 14 };
      let most = 0;
      for (let k = 0; k < 1 / STEP; k += 1) {
        roll(rows.motorcycle, m, { ...none, go: 1, hurry: true, side: 1, hand }, flat, STEP);
        most = Math.max(most, m.drift);
      }
      return { ...m, most };
    };
  assert.ok(top > 42 && top <= 45.1, `${top.toFixed(1)} m/s`);
  assert.ok(bend(false).lean > 0.7 && bend(false).lean < 0.8 && bend(false).most < 0.01);
  assert.ok(bend(true).most > 0.9 && Math.abs(bend(true).face) > Math.abs(bend(false).face) + 0.3);
});
test("a board glides through a turn: it still slides sideways where a bike follows its wheels", () => {
  const slide = (ride: "bike" | "board") => {
    const m: Motion = { ...parked(), vx: 9 };
    let most = 0;
    for (let k = 0; k < 120; k += 1) {
      roll(rows[ride], m, { ...none, go: 1, side: 1 }, flat, STEP);
      most = Math.max(most, Math.abs(-m.vx * Math.sin(m.face) + m.vy * Math.cos(m.face)));
    }
    return { most, v: Math.hypot(m.vx, m.vy) };
  };
  assert.ok(slide("board").most > 1.2, `board slides ${slide("board").most.toFixed(2)}`);
  assert.ok(slide("bike").most < 0.6, `bike slides ${slide("bike").most.toFixed(2)}`);
  assert.ok(slide("board").v > 8, `and keeps ${slide("board").v.toFixed(1)}`);
});
test("a hill slows a bike and a descent pushes it", () => {
  const at = (slope: number) =>
    drive(
      "bike",
      () => ({ go: 1 }),
      15,
      60,
      () => ({ slope, most: Infinity }),
    ).v;
  assert.ok(at(0.08) < at(0) - 0.3);
  assert.ok(at(-0.08) > at(0) + 1);
  assert.ok(at(-0.08) < 16);
});
test("people ahead slow you down, people beside and behind do not", () => {
  const m: Motion = { ...parked(), vx: 9 };
  assert.ok(crowdPace(rows.bike, m, 0, 0, [{ x: 4, y: 0.3 }]) < 5);
  assert.equal(
    crowdPace(rows.bike, m, 0, 0, [
      { x: 4, y: 3 },
      { x: -3, y: 0 },
    ]),
    Infinity,
  );
  assert.ok(crowdPace(rows.bike, m, 0, 0, [{ x: 4, y: 0 }]) < crowdPace(rows.bike, m, 0, 0, [{ x: 10, y: 0 }]));
});
test("every vehicle names a camera that exists", () => {
  for (const ride of vehicles) assert.ok(rows[ride].shot in shots, `${ride}: ${rows[ride].shot}`);
});
const flown = (script: Script, seconds: number, slope = 0) => {
  const m = parked(),
    row = rows.monowheel,
    falls: number[] = [],
    leans: number[] = [];
  for (let k = 0; k < seconds / STEP; k += 1) {
    const was = m.down;
    roll(row, m, { ...none, ...script(k * STEP) }, { slope, most: Infinity }, STEP);
    if (m.down > was) falls.push(k * STEP);
    leans.push(m.down ? 0 : Math.abs(m.lean));
  }
  return { m, falls, leans };
};
test("a monowheel is calm at its own pace, and throws you off when you hold on beyond the limit", () => {
  const calm = flown(() => ({ go: 1 }), 30),
    rash = flown((t) => ({ go: 1, hurry: t > 2 }), 14);
  assert.deepEqual(calm.falls, []);
  assert.ok(Math.max(...calm.leans) < 1e-6);
  assert.ok(rash.falls.length >= 1 && rash.falls[0] > 4, `falls at ${rash.falls}`);
  assert.ok(Math.max(...rash.leans) > 0.08, `wobbles by ${Math.max(...rash.leans).toFixed(3)}`);
});
test("whoever lets go while it wobbles stays on", () => {
  const { limit } = rows.monowheel,
    m = parked();
  let least = 0;
  for (let k = 0; k < 20 / STEP; k += 1) {
    const near = strain(limit, Math.hypot(m.vx, m.vy));
    least = Math.max(least, near);
    roll(rows.monowheel, m, { ...none, go: near > 0.5 ? 0 : 1, hurry: near < 0.5 }, flat, STEP);
    assert.equal(m.down, 0);
  }
  assert.ok(least > 0.45);
});
test("after a fall nothing is lost: he lies parked, stands up and rides on, whatever he pressed meanwhile", () => {
  const { limit } = rows.monowheel,
    m = { ...parked(), vx: (limit?.throw ?? 0) + 0.5 };
  assert.ok(limit);
  roll(rows.monowheel, m, none, flat, STEP);
  assert.equal(m.down, limit.down);
  for (let k = 0; k < limit.down / STEP + 1; k += 1)
    roll(rows.monowheel, m, { ...none, go: 1, side: 1, hurry: true }, flat, STEP);
  assert.equal(m.down, 0);
  assert.ok(Math.hypot(m.vx, m.vy) < 0.2);
  for (let k = 0; k < 2 / STEP; k += 1) roll(rows.monowheel, m, { ...none, go: 1 }, flat, STEP);
  assert.ok(Math.hypot(m.vx, m.vy) > 5);
});
test("a fall takes the same way at 30, 60 and 120 frames a second", () => {
  const [a, b, c] = [30, 60, 120].map((fps) => drive("monowheel", (t) => ({ go: 1, hurry: t >= 2 }), 14, fps));
  for (const o of [a, b])
    assert.ok(Math.hypot(o.x - c.x, o.y - c.y) < 0.05, `${Math.hypot(o.x - c.x, o.y - c.y).toFixed(3)} m apart`);
});
test("an e-bike pulls away sooner and keeps its speed uphill, and the motor is silent above 32 km/h", () => {
  const after = (ride: Ride, seconds: number, slope = 0) =>
    drive(
      ride,
      () => ({ go: 1 }),
      seconds,
      60,
      () => ({ slope, most: Infinity }),
    ).v;
  for (const ride of ["ebike", "cargo"] as const) {
    const { assist } = rows[ride],
      lost = (r: Ride) => after(r, 15) - after(r, 15, 0.08);
    assert.ok(assist && assist.until * 3.6 <= 32.1);
    assert.equal(helped(assist, 1, assist.until), 0);
    assert.equal(helped(assist, 0, 2), 0);
    assert.ok(
      after(ride, 1) > after("bike", 1) * 1.1,
      `${ride} ${after(ride, 1).toFixed(2)} m/s after a second, bike ${after("bike", 1).toFixed(2)}`,
    );
    assert.ok(
      lost(ride) < lost("bike") * 0.7,
      `${ride} loses ${lost(ride).toFixed(2)} m/s uphill, bike ${lost("bike").toFixed(2)}`,
    );
  }
});
