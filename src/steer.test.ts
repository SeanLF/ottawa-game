import assert from "node:assert/strict";
import { test } from "node:test";
import { drift, flanked, free, line, LINES, room } from "./steer.ts";

interface Body { x: number; y: number; r: number }
const ride = (still: Body[], seconds: number) => {
  let x = 0, y = 0, v = 4;
  const passed: number[] = [];
  for (let t = 0; t < seconds; t += 1 / 60) {
    const gaps = free(still.filter((b) => b.x > x - 0.5).map((b) => ({ lateral: b.y, need: b.r + 0.6, gap: Math.max(0.05, b.x - x - b.r) }))), goal = line(gaps, y), gap = room(gaps, y, goal);
    v = Math.max(0, Math.min(5, v + (gap > 1.1 + v * 0.9 ? 1 : -3) / 60));
    if (gap < 0.9) v = Math.min(v, gap * 0.5);
    y = drift(y, LINES[goal], v, 1 / 60);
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
  const end = ride([-3, -2, -1, 0, 1, 2, 3].map((y) => ({ x: 14, y, r: 0.35 })), 12);
  assert.ok(end.x < 14);
  assert.equal(end.hit, 0);
});
test("two riders who meet both keep right", () => {
  assert.ok(LINES[line(free([{ lateral: 0, need: 0.9, gap: 6 }]), 0)] < 0);
});
test("nobody swerves out towards a car that is beside them, but the other side stays free", () => {
  const ahead = free([{ lateral: 0, need: 0.9, gap: 3 }]), left = [{ lateral: 1.9, need: 1.55, gap: 0 }];
  assert.ok(LINES[line(flanked(free([{ lateral: -1.2, need: 1.9, gap: 3 }]), left, 0), 0)] < 0.35);
  assert.ok(LINES[line(flanked(ahead, left, 0), 0)] < 0);
  assert.ok(LINES[line(flanked(free([{ lateral: -1.2, need: 1.9, gap: 3 }]), [], 0), 0)] > 0);
});
