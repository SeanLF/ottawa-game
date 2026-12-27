import assert from "node:assert/strict";
import { test } from "node:test";
import type { Outline } from "../core/around.ts";
import { modelled } from "./modelled.ts";
import { clearOf, wallsNear } from "../core/room.ts";
import { solids } from "../core/solids.ts";

type Corner = [number, number, number];
const GROUND = 60,
  box = ([x0, y0, z0]: Corner, [x1, y1, z1]: Corner): number[] => {
    const at = (k: number): Corner => [k & 1 ? x1 : x0, k & 2 ? y1 : y0, k & 4 ? z1 : z0];
    return [
      [0, 1, 3, 2],
      [4, 5, 7, 6],
      [0, 1, 5, 4],
      [2, 3, 7, 6],
      [0, 2, 6, 4],
      [1, 3, 7, 5],
    ].flatMap(([a, b, c, d]) => [a, b, c, a, c, d].flatMap(at));
  };
/** A hall of 20 by 12 m with a roof at 72, a tower of 4 m at 90, a porch on columns 4 m over the ground, a step before it, and a terrace that brings its own floor. */
const hall = [
  ...box([0, 0, 60], [20, 12, 72]),
  ...box([8, 4, 72], [12, 8, 90]),
  ...box([20, 0, 64], [26, 12, 65]),
  ...box([26, 0, 60], [28, 12, 60.4]),
  ...box([-10, 0, 60], [0, 12, 64]),
];
const ring: Outline = [
    [0, 0],
    [20, 0],
    [20, 12],
    [0, 12],
  ],
  floor: Outline = [
    [-10, 0],
    [0, 0],
    [0, 12],
    [-10, 12],
  ];
const made = (outline = ring) => {
  const run = modelled(Float32Array.from(hall), { rings: [outline], floors: [[floor]], ground: () => GROUND });
  let step = run.next();
  while (!step.done) step = run.next();
  assert.ok(step.value);
  return step.value;
};
const { solid } = made();

test("whoever flies at it meets it at every height, and over it the way is free", () => {
  for (const up of [2, 5, 11])
    for (const [x, y] of [
      [0.5, 6],
      [19.5, 6],
      [10, 0.5],
      [10, 11.5],
    ])
      assert.ok(Math.abs(solid.top(x, y, GROUND + up) - 72) < 0.01, `${x} ${y} at ${up}`);
  assert.ok(Math.abs(solid.top(10, 6, 73) - 90) < 0.01);
  assert.equal(solid.top(-15, 6, 65), -Infinity);
});
test("its walls push him out on the side he came from, whichever way round the outline runs, and leave him alone on the roof", () => {
  for (const one of [solid, made([...ring].reverse() as Outline).solid]) {
    const wall = [one.near(0, 0)];
    for (const [x, y, a, b] of [
      [-0.3, 6, -0.7, 6],
      [20.3, 6, 20.7, 6],
      [10, -0.3, 10, -0.7],
      [10, 12.3, 10, 12.7],
    ]) {
      const [p, q] = clearOf(wall, x, y, GROUND + 9);
      assert.ok(Math.hypot(p - a, q - b) < 0.01, `${x} ${y}`);
    }
    assert.equal(wallsNear(wall, 1, 6, 72.3 + 1.7).length, 0);
  }
});
test("on the ground nothing changes: the posts of its outline hold him there", () => {
  assert.equal(solid.top(0.5, 6, GROUND), -Infinity);
  assert.equal(wallsNear([solid.near(0, 0)], -0.3, 6, GROUND + 1.7).length, 0);
});
test("under a porch he walks, on it he stands, and his head meets it from below", () => {
  assert.equal(solid.top(23, 6, GROUND), -Infinity);
  assert.ok(Math.abs(solid.top(23, 6, 65.3) - 65) < 0.01);
  const most = solid.under(23, 6, GROUND);
  assert.ok(most > 61.9 && most < 62);
  assert.equal(solid.top(23, 6, most), -Infinity);
});
test("a step is no roof, and neither is a terrace that brings its own floor", () => {
  assert.equal(solid.top(27, 6, 61), -Infinity);
  assert.equal(solid.top(-5, 6, 65), -Infinity);
});
test("where a house of the map stands the model goes down to the ground", () => {
  assert.ok(solid.top(23, 6, GROUND, true) > 64.9);
});
test("the city keeps several of them, each only while it stands, and lets out whoever is inside", () => {
  const { box: over } = made(),
    city = solids();
  let old = true;
  city.add(solid, () => old, over);
  city.add(
    { top: () => 100, under: () => 80, near: () => ({ edges: new Float32Array() }), holds: () => false },
    () => !old,
  );
  city.settle(-20, 6, 70);
  assert.ok(Math.abs(city.top(1, 6, 70) - 72) < 0.01);
  assert.equal(city.top(200, 6, 70), -Infinity);
  assert.equal(city.near(-20, 6).length, 1);
  assert.ok(!city.here(200, 6));
  city.settle(5, 6, 64);
  assert.equal(city.top(1, 6, 70), -Infinity);
  old = false;
  city.settle(-20, 6, 70);
  assert.equal(city.top(1, 6, 70), 100);
  assert.equal(city.under(1, 6, 70), 80);
});
