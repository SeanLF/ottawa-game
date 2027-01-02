import assert from "node:assert/strict";
import { test } from "node:test";
import { bodyAt, clearOf } from "../../../base/core/body-collision.ts";
import { solids } from "../../../base/core/solid-registry.ts";
import { carries, SOLE, STEP, underfoot } from "../../../play/player/treads.ts";
import { heldOff, passes } from "../../../play/player/wall-clearance.ts";
import type { Spot } from "./footprint-sides.ts";
import { house } from "./house-builder.ts";
import { face, type Row } from "./house-schema.ts";
import { porchSolid } from "./porch-collision.ts";

const BASE = 70,
  DEEP = 2,
  FLOOR = 0.32,
  PACE = 0.06,
  BROW = 1.7,
  TAKES = STEP.up + SOLE,
  row: Row = {
    own: 1,
    sure: 1,
    roof: { form: "flat", ridge: "along", tone: "#444444", tall: 0 },
    pictures: [{ on: 0, file: "", credit: "", line: [0, 0, 10, 0] }],
    faces: [
      face.parse({
        wall: { made: "brick", tone: "#aa6644" },
        trim: "#cccccc",
        frame: "#222222",
        ground: { tall: 3.1, units: [{ kind: "window" }, { kind: "door" }, { kind: "window" }] },
        floors: [{}],
        porch: { tone: "#ffffff", deep: DEEP, up: 2, rail: true },
      }),
    ],
  },
  corners: Spot[] = [
    [0, 0],
    [10, 0],
    [10, 9],
    [0, 9],
  ],
  { firm } = house({
    row,
    ring: { base: BASE, from: 0, top: 9, sides: corners.map((a, k) => ({ a, b: corners[(k + 1) % 4], foot: 0 })) },
    shut: [],
    seed: 3,
    room: 1,
    rooms: [],
    fine: true,
  }),
  store = solids();
store.add(porchSolid(firm), () => true, [-3, -5, 13, 12]);
const roof = (x: number, y: number, lift: number): number => {
  store.settle(x, y, BASE + lift);
  return Math.max(0, store.top(x, y, BASE + lift) - BASE);
};
const walk = ([x, y]: Spot, [dx, dy]: Spot, most: number) => {
  let lift = 0;
  const trail: number[] = [];
  for (let k = 0; k < most; k += 1) {
    const feet = lift,
      [a, b] = [x + dx * PACE, y + dy * PACE];
    if (!passes((p, q) => roof(p, q, feet) > feet + TAKES, x, y, a, b)) break;
    const under = roof(a, b, feet);
    [x, y] = heldOff(
      store.near(a, b),
      { x: a, y: b },
      bodyAt(BASE + under, feet - under, BROW, under ? 0.5 : 0.25),
      false,
    );
    lift = carries(
      underfoot((p, q) => roof(p, q, feet), x, y, feet, TAKES),
      feet,
      TAKES,
    );
    trail.push(lift);
  }
  return { x, y, lift, trail };
};

test("from the street he goes up the step and through the gap in the rail to the door, and stands on the floor", () => {
  const { y, lift, trail } = walk([5, -4], [0, 1], Math.round((4 - 0.5) / PACE));
  assert.ok(y > -0.6, `he stops ${-y} m before the door`);
  assert.ok(Math.abs(lift - FLOOR - SOLE) < 1e-6, `he stands ${lift} m up`);
  assert.ok(
    trail.some((l) => Math.abs(l - 0.16 - SOLE) < 1e-6),
    "the step carries him",
  );
});
test("the rail and the posts hold him from the street and from the porch", () => {
  for (const x of [1.2, 2.4, 7.8, 8.9]) {
    const { y } = walk([x, -4], [0, 1], 200);
    assert.ok(y < -DEEP && y > -DEEP - 1, `at ${x} he stops ${-y} m before the wall`);
  }
  const held = clearOf(store.near(2, -1.7), 2, -1.7, bodyAt(BASE + FLOOR, 0, BROW, 0.5), 0.42);
  assert.ok(held[1] > -1.45, `the rail lets him stand at ${held}`);
});
test("under the balcony he has his full height and no more than the drawing leaves him", () => {
  const room = store.under(5, -1, BASE + FLOOR) + 2 - BASE - FLOOR;
  assert.ok(room > 2.3 && room < 3, `${room} m`);
});
