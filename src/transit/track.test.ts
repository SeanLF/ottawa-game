import assert from "node:assert/strict";
import { test } from "node:test";
import { mouthHigh } from "./mouth.ts";

test("a mouth under a deck stops below the deck and never rises above the road", () => {
  assert.equal(mouthHigh(5.5, { deck: 9, ground: 8 }), 5.5);
  assert.equal(mouthHigh(8, { deck: 9, ground: null }), 7.85);
  assert.equal(mouthHigh(5.5, { deck: 4, ground: 2 }), 2.85);
});
test("a mouth under ground stops below the ground, and in the open it keeps its height", () => {
  assert.equal(mouthHigh(5.5, { deck: null, ground: 3 }), 2.5);
  assert.equal(mouthHigh(5.5, { deck: null, ground: null }), 5.5);
});
