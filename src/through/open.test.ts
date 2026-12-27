import assert from "node:assert/strict";
import { test } from "node:test";
import { below, finder, opened, stretches, type Through, within } from "./open.ts";

const room = [6, 0, 10, 0, 10, 10, 6, 10, 6, 0];
const way = (more: Partial<Through> = {}): Through => ({
  ways: [1],
  house: 77,
  kind: "house",
  whole: false,
  z: 64.5,
  floor: 60,
  room: [room],
  open: [room],
  roof: { v: [], t: [] },
  walls: [],
  posts: [],
  lamps: [],
  ...more,
});
const front = [0, 0, 20, 0, 0, 12, 60, 0],
  side = [20, 0, 20, 10, 0, 12, 60, 0],
  tower = [0, 0, 20, 0, 12, 30, 60, 0],
  other = [0, 0, 20, 0, 0, 12, 60, 1];
const given = (...rows: number[][]) => ({
  walls: Float32Array.from(rows.flat()),
  feet: Float32Array.from(rows.flatMap((r) => (r[4] ? [-99, 0] : [0.1, 3]))),
  low: Float32Array.from(rows.map((r) => (r[4] ? r[4] : -0.2))),
});
const rowsOf = (w: Float32Array) =>
  Array.from({ length: w.length / 8 }, (_, k) =>
    [...w.subarray(k * 8, k * 8 + 8)].map((v) => Math.round(v * 100) / 100),
  );

test("the front stops above the way and stays beside it", () => {
  const out = opened(given(front, side), [77], [way()]);
  assert.deepEqual(rowsOf(out.walls), [
    [0, 0, 6, 0, 0, 12, 60, 0],
    [6, 0, 10, 0, 4.5, 12, 60, 0],
    [10, 0, 20, 0, 0, 12, 60, 0],
    side,
  ]);
  assert.deepEqual(
    [...out.feet].map((v) => Math.round(v * 10) / 10),
    [0.1, 3, -99, 0, 0.1, 3, 0.1, 3],
  );
  assert.equal(out.low?.length, 4);
});
test("walls high above the way and walls of other houses stay whole", () =>
  assert.deepEqual(rowsOf(opened(given(tower, other), [77, 78], [way()]).walls), [tower, other]));
test("a bridge between two houses has no wall down to the street on any side", () =>
  assert.deepEqual(
    rowsOf(opened(given(front, side), [77], [way({ whole: true })]).walls).map((r) => r[4]),
    [4.5, 4.5],
  ));
test("a block without such a house keeps its lists", () => {
  const g = given(front);
  assert.equal(opened(g, [78], [way()]), g);
});
test("a wall that the way leaves twice opens twice", () =>
  assert.deepEqual(
    stretches([[2, 0, 4, 0, 4, 10, 2, 10, 2, 0], room], 0, 0, 20, 0).map((r) => r.map((v) => Math.round(v * 20))),
    [
      [2, 4],
      [6, 10],
    ],
  ));
test("a spot is found in its own shape only, and not in a hole", () => {
  const a = way(),
    at = finder([a, way({ room: [[30, 0, 40, 0, 40, 10, 30, 10, 30, 0]] })], (t) => t.room);
  assert.equal(at(8, 5), a);
  assert.equal(at(20, 5), null);
  assert.equal(
    within(
      [
        [0, 0, 10, 0, 10, 10, 0, 10, 0, 0],
        [4, 4, 4, 6, 6, 6, 6, 4, 4, 4],
      ],
      5,
      5,
    ),
    false,
  );
});
test("whoever is under an open house has no roof before him, and whoever is on it or flies beside its floors has", () => {
  const free = (up: number) => below(74.1, 69.9, up);
  assert.deepEqual([0, 1.7, 4, 5, 9.6].map(free), [true, true, true, false, false]);
  assert.equal(below(null, 69.9, 0), false);
});
