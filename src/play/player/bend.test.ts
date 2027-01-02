import assert from "node:assert/strict";
import { test } from "node:test";
import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { wrap } from "../../base/core/angle-wrap.ts";
import { bendPace, type Lie, parked, roll, rowOn, rows, STEP, steered, type Vehicle, type Wish } from "./move.ts";

const flat: Lie = { slope: 0, most: Infinity },
  go: Wish = { ahead: 1, side: 0, go: 1, brake: 0, hurry: false, look: 0 };
const most: Partial<Record<Vehicle, [cruise: number, hurry: number]>> = {
    bike: [7, 16],
    ebike: [7, 16],
    board: [7, 16],
    monowheel: [7, 16],
    skates: [7, 16],
    inline: [7, 16],
    scooter: [5, 10],
    cargo: [9, 20],
    snowmobile: [11, 28],
    motorcycle: [9, 32],
    dogsled: [11, 28],
    carriage: [6, 14],
  },
  all = Object.entries(most) as [Vehicle, [number, number]][];
const speed = (m: Motion): number => Math.hypot(m.vx, m.vy);
const ridden = (ride: Vehicle, wish: Partial<Wish>, seconds: number, m = parked()): Motion => {
  const row = rowOn(ride, "smooth");
  for (let t = 0; t < seconds; t += STEP) roll(row, m, { ...go, ...wish }, flat, STEP);
  return m;
};
const radius = (ride: Vehicle, wish: Partial<Wish>, m: Motion): number => {
  ridden(ride, wish, 4, m);
  const from = Math.atan2(m.vy, m.vx);
  ridden(ride, wish, 0.25, m);
  return (speed(m) * 0.25) / Math.abs(wrap(Math.atan2(m.vy, m.vx) - from));
};

for (const [ride, [cruise, hurry]] of all)
  test(`the ${ride} bends within ${cruise} m at cruise and ${hurry} m in a hurry`, () => {
    const calm = radius(ride, { side: 1 }, ridden(ride, {}, 12)),
      quick = radius(ride, { side: 1, hurry: true }, ridden(ride, { hurry: true }, ride === "monowheel" ? 6 : 12));
    assert.ok(calm <= cruise, `${calm.toFixed(1)} m at cruise`);
    assert.ok(quick <= hurry, `${quick.toFixed(1)} m in a hurry`);
  });
test("forward and over at once on one stick is a full turn, half a stick is gentle", () => {
  assert.equal(steered(0.71), 1);
  assert.equal(steered(-1), -1);
  assert.ok(steered(0.5) < 0.6 && steered(0.25) < 0.2);
  for (const [ride] of all) assert.equal(bendPace(rows[ride], steered(0.5), true), Infinity, ride);
  for (const [ride] of all)
    assert.ok(
      radius(ride, { side: steered(0.5), hurry: true }, ridden(ride, { hurry: true }, 6)) > 8 || ride === "monowheel",
      ride,
    );
});
test("a bend takes speed by itself and gives it back when it opens", () => {
  const m = ridden("bike", { hurry: true }, 14),
    before = speed(m);
  ridden("bike", { side: 1, hurry: true }, 2.5, m);
  const within = speed(m);
  ridden("bike", { hurry: true }, 1.5, m);
  const plain = ridden("bike", { hurry: true }, 1.5, { ...parked(), vx: within });
  assert.ok(within < before * 0.75, `${before.toFixed(1)} to ${within.toFixed(1)}`);
  assert.ok(
    speed(m) > before * 0.85 && speed(m) > speed(plain) + 0.8,
    `back at ${speed(m).toFixed(1)}, without it ${speed(plain).toFixed(1)}`,
  );
});
test("brake and stick let the back slide out, letting go pulls out of it, and the board slides most", () => {
  const slide = (ride: Vehicle): { slip: number; left: number; out: number } => {
    const m = ridden(ride, {}, 12);
    let slip = 0;
    for (let t = 0; t < 0.7; t += STEP) {
      ridden(ride, { side: 1, go: 0, brake: 1 }, STEP / 2, m);
      slip = Math.max(slip, Math.abs(wrap(Math.atan2(m.vy, m.vx) - m.face)));
    }
    const left = speed(m);
    ridden(ride, {}, 0.8, m);
    return { slip, left, out: speed(m) };
  };
  const board = slide("board");
  for (const ride of ["bike", "ebike", "cargo", "scooter", "monowheel", "snowmobile"] as const) {
    const { slip, left, out } = slide(ride);
    assert.ok(slip > 0.25 && slip < board.slip, `${ride} slides ${slip.toFixed(2)}, board ${board.slip.toFixed(2)}`);
    assert.ok(out > left + 1, `${ride} ${left.toFixed(1)} to ${out.toFixed(1)}`);
  }
  assert.ok(
    Math.abs(wrap(Math.atan2(ridden("bike", { go: 0, brake: 1 }, 0.5, ridden("bike", {}, 12)).vy, 1))) < 0.01,
    "a brake alone goes straight",
  );
});
test("no bend throws him off at cruise, and sliding never makes him faster", () => {
  for (const [ride] of all) {
    const m = ridden(ride, {}, 12);
    let was = speed(m);
    for (let t = 0; t < 6; t += STEP) {
      ridden(ride, { side: t % 2 < 1 ? 1 : -1, go: 0, brake: t % 3 < 1 ? 1 : 0 }, STEP / 2, m);
      assert.equal(m.down, 0, ride);
      if (was < 2) break;
      assert.ok(speed(m) <= was + 1e-6, `${ride} from ${was} to ${speed(m)}`);
      was = speed(m);
    }
  }
});
test("from a stand he turns round on the spot within three seconds, a cargo bike included", () => {
  for (const ride of ["bike", "ebike", "cargo", "scooter", "board", "monowheel", "inline"] as const) {
    const m = parked();
    let t = 0,
      x = 0,
      y = 0;
    for (; t < 6 && Math.abs(m.face) < 3.1; t += STEP) {
      roll(rowOn(ride, "smooth"), m, { ...go, go: 0, side: 1 }, flat, STEP);
      x += m.vx * STEP;
      y += m.vy * STEP;
    }
    assert.ok(t < 3 && Math.hypot(x, y) < 0.1, `${ride} ${t.toFixed(1)} s`);
  }
});
test("an S round three lamp posts 8 m apart, from cruise, on the right side of each", () => {
  const POST = 0.16,
    ME = 0.32,
    posts = [14, 22, 30],
    lines: Partial<Record<Vehicle, [wide: number, sight: number]>> = {
      cargo: [1, 2],
      board: [1.3, 0.3],
      snowmobile: [0.6, 4],
      motorcycle: [1.2, 5],
      dogsled: [1.3, 4],
    };
  for (const [ride] of all) {
    const row = rowOn(ride, "smooth"),
      m = ridden(ride, {}, 12),
      [wide, sight] = lines[ride] ?? [1.6, 3],
      gates = [...posts.map((x, k) => [x, k % 2 ? -wide : wide]), [90, 0]];
    let x = 0,
      y = 0,
      near = Infinity;
    for (let t = 0; t < 14 && x < 34; t += STEP) {
      const to = gates.find(([gx]) => gx > x + sight) ?? [90, 0],
        off = wrap(Math.atan2(to[1] - y, to[0] - x) - Math.atan2(m.vy, m.vx)),
        was = x;
      roll(row, m, { ...go, side: steered(Math.max(-1, Math.min(1, -off * 8))) }, flat, STEP);
      x += m.vx * STEP;
      y += m.vy * STEP;
      for (const [k, p] of posts.entries()) {
        near = Math.min(near, Math.hypot(x - p, y));
        if (was < p && x >= p) assert.ok(y * (k % 2 ? -1 : 1) > 0, `${ride} passes post ${k + 1} on the wrong side`);
      }
    }
    assert.ok(x >= 34 && near > POST + ME, `${ride} passes a post at ${near.toFixed(2)} m, at ${x.toFixed(0)} m`);
  }
});
test("every ride reaches nine tenths of its pace within five seconds, and nothing but people and walls holds it back", () => {
  for (const ride of [
    "bike",
    "ebike",
    "cargo",
    "scooter",
    "board",
    "horse",
    "inline",
    "dogsled",
    "snowmobile",
  ] as Vehicle[])
    assert.ok(
      speed(ridden(ride, { hurry: true }, 5)) > rowOn(ride, "smooth").hurry * 0.88,
      `${ride} ${speed(ridden(ride, { hurry: true }, 5)).toFixed(1)}`,
    );
});
test("a horse at a gallop turns within a street crossing", () => {
  const at = radius("horse", { side: 1, hurry: true }, ridden("horse", { hurry: true }, 12));
  assert.ok(at < 11, `${at.toFixed(1)} m`);
});
