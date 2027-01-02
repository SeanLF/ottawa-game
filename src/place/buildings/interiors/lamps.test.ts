import assert from "node:assert/strict";
import { test } from "node:test";
import { BAND, ceiling } from "./lamps.ts";
import type { Plan, Story } from "./plan.ts";

const box = (x0: number, y0: number, x1: number, y1: number) => ({
  outer: [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ] as [number, number][],
  holes: [],
});
const story = (over: Story["over"], ways: number[][]): Story => ({
  level: 0,
  floor: 0,
  ceiling: 4,
  plates: over,
  over,
  holes: [],
  walls: [],
  rails: [],
  rooms: [],
  ways,
});
const plan = (s: Story, ramps: Plan["ramps"] = []): Plan => ({
  name: "Mall",
  half: 1.1,
  outline: [
    [
      [-30, -30],
      [60, -30],
      [60, 30],
      [-30, 30],
    ],
  ],
  doors: [],
  ramps,
  stories: [s],
  look: { floor: "", floorTile: 1, ceiling: "", bulkhead: "" },
});
const hall = [1, 0, 1, 40, 0, 0, 60, 0];

test("the timber band ends where the ceiling is open, and no lamp hangs in it", () => {
  const s = story([box(0, -8, 25, 8), box(35, -8, 60, 8)], [hall]),
    { slats, lamps } = ceiling(s, plan(s));
  assert.ok(slats.length > 60 && lamps.length > 20);
  for (const o of slats) assert.ok(o.x <= 25 || o.x >= 35);
  for (const [x, y] of lamps) {
    assert.ok(x <= 25 || x >= 35);
    assert.ok(Math.abs(y) > BAND.half);
  }
});
test("two halls that cross share one band there, and none runs above a staircase", () => {
  const s = story([box(-30, -30, 60, 30)], [hall, [1, 2, 3, 40, 30, -25, 30, 25]]),
    { slats } = ceiling(s, plan(s, [{ levels: [0, 1], low: [6, 0], high: [14, 0] }]));
  assert.equal(slats.filter((o) => Math.hypot(o.x - 30, o.y) < 1.5 && o.uy !== 0).length, 0);
  assert.equal(slats.filter((o) => Math.hypot(o.x - 10, o.y) < 5).length, 0);
});
test("no part of a wide hall is dark: a light hangs within five metres of every place", () => {
  const s = story([box(-30, -30, 60, 30)], [hall]),
    { slats, lamps } = ceiling(s, plan(s)),
    lights = [...lamps, ...slats.map((o) => [o.x, o.y])];
  for (let x = -28; x < 58; x += 1.5)
    for (let y = -28; y < 28; y += 1.5)
      assert.ok(
        lights.some(([a, b]) => Math.hypot(a - x, b - y) < 5),
        `${x}, ${y}`,
      );
});
