import assert from "node:assert/strict";
import { test } from "node:test";
import { carries, gradual, NEAR, reaches, SOLE, steep, STEP, strolls, treads, underfoot } from "./treads.ts";

const DT = 1 / 60,
  tan = (deg: number): number => Math.tan((deg * Math.PI) / 180);
const walks = (
  roof: (x: number, y: number) => number,
  x: number,
  far: number,
  speed: number,
): { x: number; lift: number; gap: number; fell: boolean }[] => {
  const out = [];
  let lift = roof(x, 0) + SOLE;
  for (const end = x + far; x < end; ) {
    if (!steep(roof, x, 0, speed, 0, lift) && roof(x + speed * DT, 0) <= lift + STEP.up) x += speed * DT;
    else return [...out, { x, lift, gap: 0, fell: false }];
    const floor = carries(underfoot(roof, x, 0, lift, STEP.up), lift, STEP.up),
      next = floor ? treads(lift, floor, speed, DT) : null;
    out.push({ x, lift: next ?? lift, gap: (next ?? lift) - SOLE - roof(x, 0), fell: next === null });
    if (next === null) return out;
    lift = next;
  }
  return out;
};

test("on a flat roof his soles are on it", () => {
  assert.ok(walks(() => 9, 0, 10, 5).every((s) => Math.abs(s.gap) < 1e-9));
});
test("up and down a gable, walking or running, his soles stay on the slope", () => {
  for (const deg of [15, 30, 45, 55])
    for (const speed of [1.4, 5, 12]) {
      const all = walks((x) => 6 + Math.max(0, 5 - Math.abs(x - 5)) * tan(deg), 0.5, 9, speed);
      assert.ok(all.length > 9 / speed / DT - 3 && all.every((s) => !s.fell), `${deg} degrees at ${speed} m/s`);
      assert.ok(
        all.every((s) => Math.abs(s.gap) <= speed * DT * tan(deg) + 0.01),
        `${deg} degrees at ${speed} m/s`,
      );
    }
});
test("a slope like a church roof is too steep to walk up, and so is a wall", () => {
  assert.ok((walks((x) => 6 + Math.max(0, x - 2) * tan(70), 0, 9, 5).at(-1)?.x ?? 9) < 2.5);
  assert.ok((walks((x) => (x > 2 ? 8 : 6), 0, 9, 5).at(-1)?.x ?? 9) <= 2);
});
test("he takes a low step up in his stride, not in one jerk", () => {
  const all = walks((x) => (x > 2 ? 6.8 : 6), 0, 6, 5),
    end = all.at(-1);
  assert.ok(end && end.x > 5.9 && Math.abs(end.gap) < 1e-6);
  assert.ok(all.every((s, k) => !k || Math.abs(s.lift - all[k - 1].lift) < 0.2));
});
test("a low step down he walks, off a higher one he falls", () => {
  assert.ok(walks((x) => (x > 2 ? 5.6 : 6), 0, 6, 5).every((s) => !s.fell));
  for (const deep of [0.7, 3.4, 20]) {
    const end = walks((x) => (x > 2 ? 20 - deep : 20), 0, 6, 5).at(-1);
    assert.ok(end?.fell && end.x < 2.4, `${deep}`);
  }
});
test("over a gap narrower than a foot is long he walks on, over a wider one he falls", () => {
  const over = (gap: number) => walks((x) => (x > 2 && x < 2 + gap ? 0 : 8), 0, 6, 5);
  assert.ok(over(0.4).every((s) => !s.fell));
  assert.ok(over(1.2).at(-1)?.fell);
});
test("who comes down on an edge catches it from a little below, and nobody is lifted out of the street onto a roof", () => {
  assert.equal(carries(8, 7.7, STEP.holds), 8 + SOLE);
  assert.equal(carries(8, 7.2, STEP.holds), 0);
  assert.equal(carries(0.8, 0, NEAR), 0);
  assert.equal(carries(0, 5, STEP.up), 0);
});

test("stairs, a kerb and a ramp can be walked up; a bench, a low wall and a gate cannot", () => {
  const from = { x: 0, y: 0, lift: 0 },
    stairs = (rise: number, run: number) => (_: number, y: number) => Math.max(0, Math.ceil((y - 0.1) / run)) * rise,
    block = (high: number) => (_: number, y: number) => (y > 0.3 ? high : 0);
  for (const [rise, run] of [
    [0.15, 0.4],
    [0.18, 0.28],
    [0.2, 0.26],
  ])
    assert.equal(gradual(stairs(rise, run), from, 0, 0.55), true, `${rise} by ${run}`);
  assert.equal(gradual(block(0.15), from, 0, 0.55), true);
  for (const high of [0.45, 0.9, 2]) assert.equal(gradual(block(high), from, 0, 0.55), false, `${high}`);
});

const strolling = (profile: (y: number) => number, rate = 60, speed = 1.6): { most: number; lift: number } => {
  const roof = (_x: number, y: number): number => profile(y),
    dt = 1 / rate,
    pace = speed * dt;
  let y = -1,
    lift = 0,
    most = 0,
    strolled = true;
  for (let k = 0; k < 10 * rate; k += 1) {
    const floor0 = carries(profile(y), lift, reaches(lift > 0, strolled)),
      perch = floor0 > 0 && lift < floor0 + STEP.down;
    strolled = strolls(strolled, false, lift <= 0);
    const takes = reaches(perch, strolled),
      climb = takes === NEAR ? 0 : takes,
      from = { x: 0, y, lift },
      wall = (at: number): boolean => profile(at) > lift + climb && !gradual(roof, from, 0, at);
    if (!wall(y + pace) && !wall(y + 0.5)) y += pace;
    const floor = carries(profile(y), lift, takes);
    lift = treads(lift, floor, speed, dt) ?? Math.max(floor, lift - 4 * dt);
    most = Math.max(most, lift);
  }
  return { most, lift };
};
const pieces = (long: number, heights: readonly number[]) => (y: number) =>
  y < 0 ? 0 : heights[Math.min(heights.length - 1, Math.floor(y / long))]!;
test("he walks up every staircase and single step up to 27 cm, at any frame rate", () => {
  for (const rate of [30, 60, 120])
    for (const speed of [1.6, 4])
      for (const [rise, run] of [
        [0.15, 0.3],
        [0.2, 0.26],
        [0.25, 0.28],
        [0.27, 0.3],
      ] as const) {
        const flight = (y: number): number => (y < 0 ? 0 : Math.min(3, Math.ceil(y / run) * rise));
        assert.ok(strolling(flight, rate, speed).most > 2.9, `${rise} by ${run} at ${rate}, ${speed}`);
        assert.ok(strolling(pieces(1, [rise]), rate, speed).most > rise, `kerb ${rise} at ${rate}, ${speed}`);
      }
});
test("a step beside a wall is no ladder, not even after walking off a ledge", () => {
  const stops = (heights: readonly number[], most: number): void => {
    for (const rate of [30, 60, 120])
      assert.ok(strolling(pieces(0.6, heights), rate).most < most, `${heights} at ${rate}`);
  };
  stops([0.2, 1], 0.3);
  stops([0.2, 0.65, 1.3, 2.1, 3], 0.3);
  stops([0.15, 0.3, 0.45, 0.6, 0.75, 0.2, 1.05], 0.8);
  stops([0.2, 0.4, 0.6, 0.9, 0.2, 1.05, 1.9, 2.75], 1);
});
test("a roof that comes down to the ground is no path", () => {
  for (const rate of [30, 60, 120]) assert.ok(strolling((y) => Math.max(0, y * tan(58)), rate).most < 0.6);
});
test("only a jump lets him take the big step", () => {
  assert.equal(strolls(true, true, true), false);
  assert.equal(strolls(false, false, false), false);
  assert.equal(strolls(false, false, true), true);
  assert.equal(reaches(true, false), STEP.up);
  assert.equal(reaches(true, true), NEAR);
});
