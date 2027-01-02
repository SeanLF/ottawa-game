import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, type BufferGeometry } from "three";
import { hullsOf, type Mesh, type Placing, reachOf } from "./hull-slicing.ts";
import { nearestIn, type Outlined } from "./outline-collision.ts";
import { outliner } from "./outline-worker-budget.ts";

const SEAM = 0.04,
  AS_MADE: Placing = { out: 0, side: 0, up: 0, turn: 0, size: 1 };
const box = (wide: number, high: number, deep: number, x = 0, y = 0, z = 0): BufferGeometry =>
  new BoxGeometry(wide, high, deep).translate(x, y + high / 2, z);
const drawn = (...all: BufferGeometry[]): [Mesh, Placing][] =>
  all.map((g) => [{ at: g.getAttribute("position").array, index: g.index?.array }, AS_MADE]);
const holds = (parts: [Mesh, Placing][], out: number, side: number): boolean => {
  const hulls = hullsOf(parts),
    one: Outlined = {
      x: 0,
      y: 0,
      turn: 0,
      base: 0,
      wide: 1,
      deep: 1,
      tall: 1,
      reach: 9,
      hulls: () => hulls,
      live: () => true,
    };
  return nearestIn(one, out, side).far < SEAM;
};

test("a box has the outline that is drawn, with its own bottom and top", () => {
  const [{ ring, bottom, top }, ...more] = hullsOf(drawn(box(2, 1, 0.5)));
  assert.equal(more.length, 0);
  assert.deepEqual([bottom, top], [0, 1]);
  assert.deepEqual(
    [Math.max(...ring.map(([out]) => out)), Math.max(...ring.map(([, side]) => side))].map((v) => v.toFixed(2)),
    ["0.25", "1.00"],
  );
});
test("an arch stays open between its legs, and its lintel above his head is not in his way", () => {
  const arch = drawn(box(0.3, 3, 0.3, -1), box(0.3, 3, 0.3, 1), box(2.3, 0.4, 0.3, 0, 2.6));
  assert.equal(hullsOf(arch).length, 2);
  assert.ok(holds(arch, 0, 1) && holds(arch, 0, -1) && !holds(arch, 0, 0));
});
test("a hut one can enter keeps its walls and its doorway", () => {
  const hut = drawn(
    box(3, 2.4, 0.1, 0, 0, -1.5),
    box(0.1, 2.4, 3, -1.5),
    box(0.1, 2.4, 3, 1.5),
    box(0.8, 2.4, 0.1, -1.1, 0, 1.5),
    box(0.8, 2.4, 0.1, 1.1, 0, 1.5),
  );
  assert.ok(!holds(hut, 1.5, 0) && !holds(hut, 0, 0));
  for (const [out, side] of [
    [-1.5, 0],
    [0, 1.5],
    [0, -1.5],
    [1.5, 1.1],
  ])
    assert.ok(holds(hut, out, side), `${out} ${side}`);
});
test("under the top of a table nobody walks, though its legs are thin", () => {
  const legs = [-0.9, 0.9].flatMap((x) => [-0.4, 0.4].map((z) => box(0.05, 0.7, 0.05, x, 0, z)));
  assert.ok(holds(drawn(box(2, 0.05, 1, 0, 0.7), ...legs), 0, 0));
});
test("a step, a low plate and a roof stop nobody", () => {
  assert.deepEqual(hullsOf(drawn(box(2, 0.24, 2))), []);
  assert.deepEqual(hullsOf(drawn(box(2, 0.3, 2))), []);
  assert.deepEqual(hullsOf(drawn(box(2, 0.2, 2, 0, 2.2))), []);
});
test("the height of a stretched thing counts as it stands", () => {
  const low = drawn(box(2, 0.2, 2)),
    bounds = { min: { x: -1, y: 0, z: -1 }, max: { x: 1, y: 0.2, z: 1 } };
  assert.equal(hullsOf(low, 1).length, 0);
  assert.equal(hullsOf(low, 3).length, 1);
  assert.equal(reachOf(bounds, [1, 1, 1]), 0);
  assert.equal(reachOf(bounds, [1, 3, 1]), Math.SQRT2);
});
test("outlines are made once, in pieces, and nothing waits for them", () => {
  let now = 0,
    asked = 0;
  const { hulls, step } = outliner(() => (now += 1)),
    parts = () => {
      asked += 1;
      return drawn(box(0.3, 3, 0.3, -1), box(0.3, 3, 0.3, 1));
    };
  assert.equal(hulls("arch", 1, parts), null);
  let steps = 0;
  for (; !hulls("arch", 1, parts); steps += 1) step();
  assert.ok(steps > 1, `${steps}`);
  assert.equal(hulls("arch", 1, parts)?.length, 2);
  assert.equal(asked, 1);
});
