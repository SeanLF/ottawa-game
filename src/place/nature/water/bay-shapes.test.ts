import assert from "node:assert/strict";
import { test } from "node:test";
import type { Point } from "../beach/sand-areas.ts";
import { beyond, joined, type Shape, seam, sizeOf } from "./bay-shapes.ts";

const box = (x0: number, y0: number, x1: number, y1: number): Point[] => [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ],
  LINES = [-300, -100, 100, 300];

test("a river that was cut off at the old edge goes on as one shape, and loses and gains no ground", () => {
  const known: Shape = [box(-100, -20, 40, 20)],
    [more, ...none] = beyond([box(-900, -20, 40, 20)], 100, 300),
    [whole, ...rest] = joined([known, more], LINES);
  assert.equal(none.length + rest.length, 0);
  assert.equal(sizeOf(more), 200 * 40);
  assert.equal(sizeOf(whole), sizeOf(known) + sizeOf(more));
  assert.equal(whole.length, 1, "no wall is left where the old edge was");
  assert.ok(!whole[0].some(([x, y]) => x === -100 && Math.abs(y) < 20));
});

test("the two sides of the old edge may be a few centimetres apart", () => {
  const known: Shape = [box(-100, -25, 40, 25)],
    [more] = beyond([box(-900, -20, 40, 20)], 100, 300),
    all = joined([known, more], LINES);
  assert.equal(all.length, 1);
  assert.equal(sizeOf(all[0]), 140 * 50 + 200 * 40);
});

test("water that leaves the old square and comes back is one bend outside, and an island in it stays an island", () => {
  const [bend, ...none] = beyond([box(50, -80, 200, 80), box(140, -10, 160, 10).toReversed()], 100, 300);
  assert.equal(none.length, 0);
  assert.equal(bend.length, 2);
  assert.equal(sizeOf(bend), 100 * 160 - 400);
});

test("a lake round the corner of the old square is one shape and not one for every side", () => {
  const all = beyond([box(50, 50, 200, 200)], 100, 300);
  assert.equal(all.length, 1);
  assert.equal(sizeOf(all[0]), 150 * 150 - 50 * 50);
});

test("two arms that a straight cut would tie together along the edge are two shapes", () => {
  const fork: Point[] = [
    [0, -50],
    [250, -50],
    [250, -30],
    [90, -30],
    [90, 30],
    [250, 30],
    [250, 50],
    [0, 50],
  ];
  assert.deepEqual(beyond([fork], 100, 300).map(sizeOf), [150 * 20, 150 * 20]);
});

test("a shape goes on from the piece it touches, not from one that only ends at the same line", () => {
  const [more] = beyond([box(0, -20, 200, 20)], 100, 300);
  assert.equal(seam(more, [box(0, -20, 100, 20)], LINES), 40);
  assert.equal(seam(more, [box(0, 40, 100, 60)], LINES), 0);
});
