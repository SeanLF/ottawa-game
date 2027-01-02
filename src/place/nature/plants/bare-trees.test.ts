import assert from "node:assert/strict";
import { test } from "node:test";
import { leafless, leavesOf, onlyDreamt, shrubReach } from "./bare-trees.ts";

test("no leaves are sent when the cold has taken the last one, and all of them while one may still hang", () => {
  assert.equal(leavesOf(300, false, 1), 0);
  assert.equal(leavesOf(300, false, 0.98), 300);
  assert.equal(leafless(0), false);
});
test("a spruce keeps its needles in January", () => assert.equal(leavesOf(300, true, 1), 300));
test("a shrub is sent only as far as it is drawn", () => {
  assert.equal(shrubReach(1), 79);
  assert.equal(shrubReach(40), 200);
});
test("a shrub of the dream is told from one of today and one of both", () =>
  assert.deepEqual([3.5, 19.5, 35.5].map(onlyDreamt), [false, true, false]));
