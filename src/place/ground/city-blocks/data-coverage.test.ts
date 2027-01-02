import assert from "node:assert/strict";
import { test } from "node:test";
import { areas, nearest, sourced } from "./data-coverage.ts";

test("where the builder has no streets and houses, no block is asked for, and the nearest one that exists is found", () => {
  assert.ok(sourced(0, 0) && sourced(-23, -24) && sourced(24, 24) && sourced(25, -4) && sourced(36, 16));
  assert.ok(
    !sourced(34, -10) && !sourced(-24, 0) && !sourced(0, 25) && !sourced(37, 0) && !sourced(25, 17),
    "a place far out, and the first blocks past each edge",
  );
  assert.deepEqual(nearest(34, -10), [34, -4], "south of the eastern part its own edge is closer than the old city");
  assert.deepEqual(nearest(26, 24), [24, 24], "beside the north-east corner of the old city");
  for (const [i, j] of [
    [34, -10],
    [-90, 60],
    [3, 3],
    [60, 5],
  ])
    assert.ok(sourced(...nearest(i, j)));
});

test("the areas in metres hold exactly the blocks there are, so no simple tree is taken away where no block will come", () => {
  const inside = (x: number, y: number) => areas.some((p) => x >= p.west && x < p.east && y >= p.south && y < p.north);
  for (let i = -30; i < 42; i++)
    for (let j = -30; j < 30; j++) assert.equal(inside(i * 128 + 0.1, j * 128 + 127.9), sourced(i, j), `${i},${j}`);
});

test("sourced agrees with nearest on every whole block in the tested range", () => {
  for (let i = -40; i <= 50; i++)
    for (let j = -40; j <= 40; j++)
      assert.equal(sourced(i, j), nearest(i, j)[0] === i && nearest(i, j)[1] === j, `${i},${j}`);
});
