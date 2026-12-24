import assert from "node:assert/strict";
import { test } from "node:test";
import { longer, marked, roadway } from "./roads.ts";

const street = [0, 1, 1, 1, 3, 50, 2, 0, 0, 0, 0, 100, 0];
test("the roadway is as wide as its lanes, plus the room asked for", () => {
  const on = roadway([street]);
  assert.ok(on(50, 2.9, 0) && !on(50, 3.1, 0));
  assert.ok(on(50, 4, 1.2) && !on(50, 4.3, 1.2) && !on(50, 40, 1.2));
});
test("a cycle path is not a roadway", () => {
  assert.equal(roadway([street.with(6, -1)])(50, 0, 0), false);
});
test("a longer line keeps its direction, and marks do not move it", () => {
  assert.deepEqual(longer([0, 0, 5, 0, 5, 5], 1, 2), [-1, 0, 5, 0, 5, 7]);
  const { cut, long } = marked([0, 0, 10, 0], [4, -4]);
  assert.equal(long, 10);
  assert.deepEqual(cut, [0, 0, 4, 0, 6, 0, 10, 0]);
});
