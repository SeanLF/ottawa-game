import assert from "node:assert/strict";
import { test } from "node:test";
import { jerkOf, weightOf } from "./hit-weights.ts";

test("a head counts for at least its worth and a leg for half", () => {
  assert.equal(weightOf("head", 3, 1, false), 3);
  assert.equal(weightOf("head", 3, 9, false), 9);
  assert.equal(weightOf("leg", 3, 2, true), 1);
  assert.equal(weightOf("leg", 3, 2, false), 2);
});
test("he jerks from the side that was hit, and trips on a leg", () => {
  assert.equal(jerkOf(true, "left"), "trips");
  assert.equal(jerkOf(false, "left"), "jerks-left");
  assert.equal(jerkOf(false, "right"), "jerks-right");
  assert.equal(jerkOf(false, "middle"), "jerks-back");
});
