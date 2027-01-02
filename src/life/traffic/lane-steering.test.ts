import assert from "node:assert/strict";
import { test } from "node:test";
import { calm, flanked, free, LINES, line, peeks, rings, room, swerve } from "./lane-steering.ts";

interface Body {
  x: number;
  y: number;
  r: number;
}
const ride = (still: Body[], seconds: number) => {
  let x = 0,
    y = 0,
    slide = 0,
    v = 4;
  const passed: number[] = [];
  for (let t = 0; t < seconds; t += 1 / 60) {
    const gaps = free(
        still
          .filter((b) => b.x > x - 0.5)
          .map((b) => ({ lateral: b.y, need: b.r + 0.6, gap: Math.max(0.05, b.x - x - b.r) })),
      ),
      goal = line(gaps, y),
      gap = room(gaps, y, goal);
    v = Math.max(0, Math.min(5, v + (gap > 1.1 + v * 0.9 ? 1 : -3) / 60));
    if (gap < 0.9) v = Math.min(v, gap * 0.5);
    ({ off: y, slide } = swerve({ off: y, slide }, LINES[goal], v, 1 / 60));
    x += v / 60;
    for (const b of still) if (Math.hypot(b.x - x, b.y - y) < b.r + 0.2) passed.push(b.x);
  }
  return { x, y, hit: passed.length };
};
test("one person standing in the way does not stop a rider, and nobody is hit", () => {
  const end = ride([{ x: 12, y: 0, r: 0.35 }], 12);
  assert.ok(end.x > 30, `stuck at ${end.x.toFixed(1)}`);
  assert.equal(end.hit, 0);
  assert.ok(Math.abs(end.y) < 0.1, "back on the line afterwards");
});
test("a rider who already stands behind somebody gets out again", () => {
  assert.ok(ride([{ x: 1.4, y: 0, r: 0.35 }], 14).x > 20);
});
test("a closed row of people is not ridden into", () => {
  const end = ride(
    [-3, -2, -1, 0, 1, 2, 3].map((y) => ({ x: 14, y, r: 0.35 })),
    12,
  );
  assert.ok(end.x < 14);
  assert.equal(end.hit, 0);
});
test("two riders who meet both keep right", () => {
  assert.ok(LINES[line(free([{ lateral: 0, need: 0.9, gap: 6 }]), 0)] < 0);
});
test("a swerve starts and ends softly and does not overshoot by more than a hand", () => {
  let now = { off: 0, slide: 0 },
    far = 0,
    jerk = 0;
  for (let t = 0; t < 5; t += 1 / 60) {
    const next = swerve(now, 1.4, 5, 1 / 60);
    jerk = Math.max(jerk, Math.abs(next.slide - now.slide) * 60);
    now = next;
    far = Math.max(far, now.off);
  }
  assert.ok(jerk < 2.3);
  assert.ok(far < 1.5, far.toFixed(2));
  assert.equal(now.off, 1.4);
  assert.equal(now.slide, 0);
});
test("a rider slows down beside a child more than beside an adult, and not for somebody across the road", () => {
  const beside = (child: boolean, lateral: number) => calm([{ lateral, ahead: 2, child }], 0);
  assert.ok(beside(true, 1) < 2.6);
  assert.ok(beside(false, 1) > beside(true, 1) + 1);
  assert.equal(beside(true, 3), Infinity);
  assert.equal(beside(false, 1.6), Infinity);
  assert.equal(calm([{ lateral: 0.5, ahead: -1, child: true }], 0), Infinity);
});
test("the bell rings once for somebody in the way, not for a rider of equal pace", () => {
  assert.ok(rings(7, 4.5, 0.8, 99));
  assert.ok(!rings(7, 4.5, 0.8, 2));
  assert.ok(!rings(7, 4.5, 4.2, 99));
  assert.ok(!rings(20, 4.5, 0, 99));
});
test("a rider looks over the left shoulder before moving left, unless there is no time", () => {
  assert.equal(peeks(0, 0.7, 9, 9), 1);
  assert.ok(peeks(0, -0.7, 9, 9) < 0);
  assert.equal(peeks(0, 0.7, 2, 9), 0);
  assert.equal(peeks(0, 0, 9, 9), 0);
});
test("nobody swerves out towards a car that is beside them, but the other side stays free", () => {
  const ahead = free([{ lateral: 0, need: 0.9, gap: 3 }]),
    left = [{ lateral: 1.9, need: 1.55, gap: 0 }];
  assert.ok(LINES[line(flanked(free([{ lateral: -1.2, need: 1.9, gap: 3 }]), left, 0), 0)] < 0.35);
  assert.ok(LINES[line(flanked(ahead, left, 0), 0)] < 0);
  assert.ok(LINES[line(flanked(free([{ lateral: -1.2, need: 1.9, gap: 3 }]), [], 0), 0)] > 0);
});
