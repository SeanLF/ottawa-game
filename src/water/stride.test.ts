import assert from "node:assert/strict";
import { test } from "node:test";
import { strideOf, swayAt } from "./stride.ts";

const acts = { walk: [0, 25, 20, 1.3], skate: [900, 36, 20, 4], "skate-calm": [936, 36, 20, 4] };
test("the path swings furthest right at frame 14 and furthest left at frame 32", () => {
  const act = strideOf(acts, 4, false, 0), right = Array.from({ length: 36 }, (_, f) => swayAt(act, f / act[2]).right);
  assert.equal(right.indexOf(Math.max(...right)), 14);
  assert.equal(right.indexOf(Math.min(...right)), 32);
});
test("a skater starts gliding right when the left foot pushes at frame 0, and left at frame 18", () => {
  const act = strideOf(acts, 4, false, 0), step = (f: number) => swayAt(act, (f + 1) / act[2]).right - swayAt(act, f / act[2]).right;
  assert.ok(step(1) > 0 && step(19) < 0);
});
test("without a skating motion people keep the walking one", () => { assert.equal(strideOf({ walk: acts.walk }, 4, true, 0)[1], 25); });
test("hands behind the back only where that motion exists", () => { assert.equal(strideOf({ skate: acts.skate }, 3, true, 0)[0], 900); assert.equal(strideOf(acts, 3, true, 0)[0], 936); });
