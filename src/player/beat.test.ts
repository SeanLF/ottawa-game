import assert from "node:assert/strict";
import { test } from "node:test";
import { extra, fair, rateOf } from "./beat.ts";

test("the clock of the page is told apart at 60 and 120, also with a slow frame between", () => {
  assert.equal(rateOf([17, 16, 17, 100, 17, 16, 33, 17]), 60);
  assert.equal(rateOf([8, 9, 8, 8, 25, 8, 9, 8]), 120);
  assert.equal(rateOf([]), 60);
});
test("the frame between comes half way, and only when it fits", () => {
  const beat = { period: 1000 / 60, cost: 5 };
  assert.ok(Math.abs((extra(1000, 1005, beat, 0) ?? 0) - 1008.33) < 0.01);
  assert.equal(extra(1000, 1011, beat, 0), null);
  assert.equal(extra(1000, 1005, { ...beat, cost: 9 }, 0), null);
  assert.equal(extra(1000, 1005, beat, 2), null);
  assert.equal(extra(1000, 1003, { period: 1000 / 120, cost: 3 }, 0), null);
});
test("a display of 120 does not push the picture sharper until it falls under 120", () => {
  assert.equal(fair(59, 60), 59);
  assert.equal(fair(118, 120), 60);
  assert.equal(fair(80, 120), 55);
  assert.equal(fair(44, 120), 44);
});
