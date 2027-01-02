import assert from "node:assert/strict";
import { test } from "node:test";
import { bodyAt, clearOf } from "../../../base/core/body-collision.ts";
import { walled } from "../../../play/player/cover.ts";
import { closing, on, opened, type Plan, type Point, type Room, rules, type Segment } from "./plan.ts";

const box = (x0: number, y0: number, x1: number, y1: number) => ({
  outer: [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ] as [number, number][],
  holes: [],
});
const ring = (x0: number, y0: number, x1: number, y1: number): Segment[] => [
  [x0, y0, x1, y0],
  [x1, y0, x1, y1],
  [x1, y1, x0, y1],
  [x0, y1, x0, y0],
];
const shop: Room = {
  name: "Shop",
  kind: "clothes",
  group: "clothes",
  area: 36,
  at: [23, 7],
  floor: [box(20, 4, 26, 10)],
  solid: [[20, 10, 26, 10]],
  glass: [
    [20, 4, 22, 4],
    [24, 4, 26, 4],
  ],
  front: [[20, 4, 26, 4]],
  door: [22, 4, 24, 4],
  shut: false,
};
const story = (level: number, floor: number, plates: Plan["stories"][number]["plates"], more = {}) => ({
  level,
  floor,
  ceiling: floor + 4,
  plates,
  over: [],
  holes: [],
  walls: [],
  rails: [],
  rooms: [],
  ways: [],
  ...more,
});
const plan: Plan = {
  name: "Mall",
  half: 1.1,
  outline: [],
  look: { floor: "", floorTile: 1, ceiling: "", bulkhead: "" },
  doors: [{ at: [0, 0], out: [-1, 0], level: 0, street: 9.5, to: "Main Street", half: 3, run: 2 }],
  ramps: [{ levels: [0, 1], low: [10, 0], high: [18, 0] }],
  stories: [
    story(0, 10, [box(0, -4, 40, 4)], { rooms: [shop], walls: ring(0, -4, 40, 4).slice(0, 1) }),
    story(1, 14.6, [box(18, -4, 40, 4)]),
  ],
};
type Spot = [number, number, number];
const mall = rules(plan);
const walk = (x: number, y: number, z: number, dx: number, dy: number, steps: number) => {
  for (let k = 0; k < steps; k += 1) {
    if (mall.ground(x + dx, y + dy, z) !== null) {
      x += dx;
      y += dy;
    }
    [x, y] = clearOf([mall], x, y, z + 1.7, 0.42);
    z = mall.ground(x, y, z) ?? z;
  }
  return [x, y, z];
};
test("walking onto an escalator takes you to the next floor and back down", () => {
  const [x, , z] = walk(8, 0, 10, 0.08, 0, 150);
  assert.ok(x > 18 && Math.abs(z - 14.6) < 1e-6, `ended at ${x.toFixed(1)}, height ${z.toFixed(2)}`);
  const [, , down] = walk(x, 0, z, -0.08, 0, 160);
  assert.ok(Math.abs(down - 10) < 1e-6, `came down to ${down.toFixed(2)}`);
});
test("nobody climbs an escalator from its side", () => {
  const [, y, z] = walk(12, 3, 10, 0, -0.08, 60);
  assert.ok(y > 1.4 && z === 10, `ended ${y.toFixed(2)} m from the middle at height ${z.toFixed(2)}`);
});
test("a shop is entered by its door and not through its window", () => {
  assert.ok(walk(23, 2, 10, 0, 0.08, 60)[1] > 6);
  assert.ok(walk(21, 2, 10, 0, 0.08, 60)[1] < 3.7);
});
test("a click lands on the floor you see, not on a floor behind a wall", () => {
  const met = mall.meet([5, 0, 11.7], [0, -0.9, -0.43]);
  assert.equal(met?.kind, "ground");
  assert.equal(mall.meet([5, 0, 11.7], [0, -1, -0.1])?.kind, "wall");
});
test("no ceiling of the top floor covers an opening in its floor", () => {
  const square = (a: number, b: number): Point[] => [
      [a, a],
      [b, a],
      [b, b],
      [a, b],
    ],
    empty = { plates: [], walls: [], rails: [], rooms: [], ways: [] },
    story = (level: number) => ({
      ...empty,
      level,
      floor: level * 5,
      ceiling: level * 5 + 4,
      over: [{ outer: square(0, 20), holes: [] }],
      holes: [{ outer: square(5, 9), holes: [square(6, 7)] }],
    });
  const after = opened({ stories: [story(0), story(1)] } as unknown as Plan);
  assert.deepEqual(
    [
      on(after.stories[1].over, 7.5, 7.5),
      on(after.stories[1].over, 6.5, 6.5),
      on(after.stories[1].over, 12, 12),
      on(after.stories[0].over, 7.5, 7.5),
    ],
    [false, false, true, true],
  );
});
test("two wall ends that nearly meet are joined, corners that meet are left alone", () => {
  assert.deepEqual(
    closing(
      [
        [0, 0, 5, 0],
        [5, 0, 5, 4],
        [5.15, 4.1, 9, 4],
      ],
      [[9.2, 4]],
    ),
    [
      [5, 4, 5.15, 4.1],
      [9, 4, 9.2, 4],
    ],
  );
});

const atrium: Plan = {
    ...plan,
    doors: [{ ...plan.doors[0], at: [-20, 0], street: 12, run: 4 }],
    ramps: [{ levels: [0, 1], low: [5, 8], high: [12, 8] }],
    stories: [
      story(0, 10, [box(-20, -10, 40, 10)]),
      story(1, 14.6, [box(0, -10, 6, 10), box(12, -10, 40, 10)], {
        rails: [
          [6, -10, 6, 6.9],
          [12, -10, 12, 6.9],
        ],
      }),
    ],
  },
  above = rules(atrium);
const towards = (from: Spot, to: Spot) =>
  above.meet(from, [to[0] - from[0], to[1] - from[1], to[2] - from[2]].map((v) => v / 10) as Spot);
test("a look over a railing meets the floor below and the floor across, not a wall in the air", () => {
  const eye: Spot = [5.6, 0, 16.3],
    below = towards(eye, [11, 0, 10]),
    across = towards(eye, [30, 0, 14.6]);
  assert.deepEqual([below?.kind, below?.z], ["ground", 10]);
  assert.deepEqual([across?.kind, across?.z], ["ground", 14.6]);
});
test("a look at 0.8 m meets the glass of the railing", () => {
  const met = above.meet([4, 0, 15.4], [1, 0, 0]);
  assert.equal(met?.kind, "wall");
  assert.ok(Math.abs((met?.t ?? 0) - 2) < 1e-6);
});
test("a shot over a railing passes, one at the glass does not", () => {
  const list = [{ edges: above.edges }];
  assert.equal(walled(list, [5, 0, 15.9], [11, 0, 15.9]), false);
  assert.equal(walled(list, [5, 0, 15.4], [11, 0, 15.4]), true);
});
test("walking into a railing stops him, on a floor and at the head of an escalator", () => {
  for (const [x, y, dx] of [
    [4, 0, 0.08],
    [14, 0, -0.08],
    [14, 6, -0.08],
  ]) {
    let at: [number, number] = [x, y];
    for (let k = 0; k < 60; k += 1) at = clearOf([above], at[0] + dx, at[1], bodyAt(14.6, 0, 1.7), 0.42);
    assert.ok(dx > 0 ? at[0] < 5.6 : at[0] > 12.4, `ended at ${at.map((v) => v.toFixed(2))}`);
  }
});
test("a railing holds his body as high as it is drawn and no higher", () => {
  const at = (up: number): [number, number] => clearOf([above], 5.9, 0, bodyAt(14.6, up, 1.7), 0.42);
  assert.notDeepEqual(at(1.05), [5.9, 0]);
  assert.deepEqual(at(1.15), [5.9, 0]);
});
test("a click on another floor is refused when a railing stands between, and goes down the escalator", () => {
  assert.equal(above.straight([5, 0, 14.6], [11, 0], 10), false);
  assert.equal(above.straight([5, 0, 14.6], [30, 0], 14.6), false);
  assert.equal(above.straight([5, 0, 14.6], [2, 5], 14.6), true);
  assert.equal(above.straight([14, 8, 14.6], [3, 8], 10), true);
});
