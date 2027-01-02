import assert from "node:assert/strict";
import { test } from "node:test";
import { bleed, masked } from "./alpha-pixels.ts";

test("clear pixels take the mean colour of the solid ones, so leaf edges do not turn dark", () => {
  const d = Uint8ClampedArray.from([10, 100, 20, 255, 30, 140, 40, 255, 0, 0, 0, 0, 90, 90, 90, 120]);
  bleed(d);
  assert.deepEqual([...d], [10, 100, 20, 255, 30, 140, 40, 255, 20, 120, 30, 0, 90, 90, 90, 120]);
});
test("a picture without solid pixels stays as it is", () => {
  const d = Uint8ClampedArray.from([1, 2, 3, 0]);
  bleed(d);
  assert.deepEqual([...d], [1, 2, 3, 0]);
});
test("the mask picture becomes the alpha of the other one", () => {
  const d = Uint8ClampedArray.from([1, 2, 3, 255, 4, 5, 6, 255]);
  masked(d, Uint8ClampedArray.from([7, 0, 0, 255, 9, 0, 0, 255]));
  assert.deepEqual([...d], [1, 2, 3, 7, 4, 5, 6, 9]);
});
