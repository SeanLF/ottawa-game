import assert from "node:assert/strict";
import { test } from "node:test";
import { away, parted } from "./deck-spans.ts";

const span = (x: number) => ({
  rings: [
    [
      [x, 0],
      [x + 100, 0],
      [x + 100, 10],
      [x, 10],
    ] as [number, number][],
  ],
});

test("a long bridge is as near as its nearest side, and under your feet it is at 0", () => {
  assert.deepEqual([away(span(0), 50, 5), away(span(0), 130, 50)], [0, 50]);
});
test("bridges within reach are built now and the others wait, none is lost", () => {
  const [a, b, c] = [span(0), span(900), span(5000)];
  assert.deepEqual(parted([a, b, c], 0, 0, 1000), [[a, b], [c]]);
  assert.deepEqual(parted([a, b, c], 0, 0, Infinity), [[a, b, c], []]);
});
