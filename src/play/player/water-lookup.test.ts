import assert from "node:assert/strict";
import { test } from "node:test";
import { pool } from "./water-lookup.ts";

test("baked canal basins and river triangles retain their kind at the water level", () => {
  for (const [sort, kind] of [
    [0, "river"],
    [1, "canal"],
    [2, "canal"],
    [3, null],
  ] as const) {
    const xys = [
        [0, 0],
        [6, 0],
        [0, 6],
      ],
      water = pool(
        xys.flatMap(([x, y]) => [x, y, 60, 0, sort, 0, 0, 0, 0]),
        [0, 1, 2],
      );
    assert.equal(water(1, 1), 60);
    assert.equal(water.kind(1, 1), kind);
    assert.equal(water.kind(6, 6), null);
  }
});
