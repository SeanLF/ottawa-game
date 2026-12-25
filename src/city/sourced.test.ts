import assert from "node:assert/strict";
import { test } from "node:test";
import { area, nearest, sourced } from "./sourced.ts";

test("where the builder has no streets and houses, no block is asked for, and the nearest one that exists is found", () => {
  assert.ok(sourced(0, 0) && sourced(-23, -24) && sourced(24, 24));
  assert.ok(!sourced(34, -10) && !sourced(-24, 0) && !sourced(0, 25), "the place Sean flew to, and the first blocks past each edge");
  assert.deepEqual(nearest(34, -10), [24, -10]);
  for (const [i, j] of [[34, -10], [-90, 60], [3, 3]]) assert.ok(sourced(...nearest(i, j)));
});

test("the area in metres ends where the last block ends, so no simple tree is taken away where no block will come", () => {
  const at = (x: number, y: number) => sourced(Math.floor(x / 128), Math.floor(y / 128)), { west, east, south, north } = area;
  assert.ok(at(west, south) && at(east - 0.1, north - 0.1));
  assert.ok(!at(west - 0.1, 0) && !at(east, 0) && !at(0, south - 0.1) && !at(0, north));
});
