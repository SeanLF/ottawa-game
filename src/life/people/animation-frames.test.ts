import assert from "node:assert/strict";
import { test } from "node:test";
import { beatAt, movingOf, shifted, stillOf } from "./animation-frames.ts";

test("a beat runs through its frames and wraps both ways", () => {
  const row = [10, 4, 2, 1];
  assert.equal(beatAt(row, 0), 1);
  assert.equal(beatAt(row, 1), 3);
  assert.equal(beatAt(row, 2), 1);
  assert.equal(beatAt([10, 4, 2, -1], 0), 3);
});
test("the same row keeps the fade and the phase it had, a new row starts fresh unless it was fading", () => {
  const had = [10, 4, 2, 1, 7, 8, 9, 0];
  assert.deepEqual(shifted(had, [10, 4, 2, 3], 5), [10, 4, 2, 3, 7, 8, 9, 0]);
  assert.deepEqual(shifted(had, [20, 6, 3, 2], 5), [20, 6, 3, 2, 10, 4, beatAt(had, 5), 1]);
  const fading = [10, 4, 2, 1, 7, 8, 9, 1];
  assert.deepEqual(shifted(fading, [20, 6, 3, 2], 5), [20, 6, 3, 2, 7, 8, 9, 1]);
});
test("each moving act has its standing one, and a standing one turns back into a moving one", () => {
  assert.equal(stillOf("walk"), "stand");
  assert.equal(stillOf("cane"), "cane-stand");
  assert.equal(stillOf("talk"), "stand");
  assert.equal(movingOf("stand"), "walk");
  assert.equal(movingOf("umbrella-stand"), "umbrella");
  assert.equal(movingOf("cane-stand"), "cane");
  assert.equal(movingOf("asks-stand"), "walk");
  assert.equal(movingOf("walk"), "walk");
});
