import assert from "node:assert/strict";
import { test } from "node:test";
import { begins, moves } from "./touch-gesture.ts";

const start = begins(100, 100, 0);
test("a quick push to the left shows the next page, to the right the one before, and only once", () => {
  const [next, by] = moves(start, 50, 104, 90);
  assert.deepEqual([next.does, by], ["turned", 1]);
  assert.equal(moves(next, 0, 104, 120)[1], 0);
  assert.equal(moves(start, 150, 96, 90)[1], -1);
});
test("a finger that trembles still taps", () => {
  assert.equal(moves(start, 104, 97, 120)[0].does, "tap");
});
test("a finger that rests looks, and then slides over the ring without a page turning", () => {
  const [looks] = moves(start, 100, 100, 230);
  assert.equal(looks.does, "looks");
  assert.deepEqual(moves(looks, 20, 100, 260), [looks, 0]);
});
