import assert from "node:assert/strict";
import { test } from "node:test";
import { crowdUsual } from "./crowd-size.ts";

test("the usual crowd is bounded by the share and by the ways in reach", () => {
  assert.equal(crowdUsual(0, 1, 1000, 1), 130);
  assert.equal(crowdUsual(0, 0.5, 1000, 1), 65);
  assert.equal(crowdUsual(0, 0.5, 50, 1), 25);
  assert.equal(crowdUsual(0, 0.333, 100, 1), 33);
  assert.equal(crowdUsual(0, 2, 100, 1), 130);
});
test("a dream allows more people and a lower quality draws fewer", () => {
  assert.equal(crowdUsual(1, 1, 1000, 1), 210);
  assert.equal(crowdUsual(1, 0.2, 1000, 1), 42);
  assert.equal(crowdUsual(1, 0.5, 50, 1), 45);
  assert.equal(crowdUsual(0, 1, 1000, 0.5), 65);
  assert.equal(crowdUsual(1, 1, 1000, 0.5), 105);
});
