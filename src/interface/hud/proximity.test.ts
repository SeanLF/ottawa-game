import assert from "node:assert/strict";
import { test } from "node:test";
import type { Plan } from "../../place/buildings/interiors/plan.ts";
import { beside, roomAt } from "./proximity.ts";

const plan = {
  outline: [
    [
      [0, 0],
      [100, 0],
      [100, 50],
      [0, 50],
    ],
  ],
} as unknown as Plan;
const doors: [number, number, number][] = [
  [0, 25, -1],
  [100, 25, 1],
];
const inn = {
  plan,
  nearest: (x: number, y: number) =>
    doors.reduce((a, b) => (Math.hypot(b[0] - x, b[1] - y) < Math.hypot(a[0] - x, a[1] - y) ? b : a)),
  outside: ([x, y, out]: [number, number, number], far: number): [number, number] => [x + out * far, y],
};

test("nobody is set down under the shopping centre, but in front of its nearest door", () => {
  assert.deepEqual(beside(inn, { x: 80, y: 20 }), { x: 102.6, y: 25 });
  assert.deepEqual(beside(inn, { x: 10, y: 40 }), { x: -2.6, y: 25 });
});
test("a place beside the centre stays where it is", () => {
  assert.deepEqual(beside(inn, { x: 120, y: 20 }), { x: 120, y: 20 });
  assert.deepEqual(beside(null, { x: 80, y: 20 }), { x: 80, y: 20 });
});
test("a place under the roof is a place inside, on the level asked for", () => {
  assert.deepEqual(roomAt(plan, { x: 80, y: 20 }, 2), { x: 80, y: 20, level: 2 });
  assert.equal(roomAt(plan, { x: 120, y: 20 }, 2), null);
  assert.equal(roomAt(undefined, { x: 80, y: 20 }), null);
});
