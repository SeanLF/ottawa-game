import assert from "node:assert/strict";
import { test } from "node:test";
import { nearest, sourced } from "./sourced.ts";

test("where the builder has no streets and houses, no block is asked for, and the nearest one that exists is found", () => {
  assert.ok(sourced(0, 0) && sourced(-23, -24) && sourced(24, 24));
  assert.ok(!sourced(34, -10) && !sourced(-24, 0) && !sourced(0, 25), "the place Sean flew to, and the first blocks past each edge");
  assert.deepEqual(nearest(34, -10), [24, -10]);
  for (const [i, j] of [[34, -10], [-90, 60], [3, 3]]) assert.ok(sourced(...nearest(i, j)));
});
