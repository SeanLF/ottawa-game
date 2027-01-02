import assert from "node:assert/strict";
import { test } from "node:test";
import rules from "./boaters.json" with { type: "json" };
import { aside, strideOf, swayAt } from "./skate-stride.ts";

const acts = { walk: [0, 25, 20, 1.3], skate: [900, 36, 20, 4], "skate-calm": [936, 36, 20, 4] };
test("the path swings furthest right at frame 14 and furthest left at frame 32", () => {
  const act = strideOf(acts, 4, false, 0),
    right = Array.from({ length: 36 }, (_, f) => swayAt(act, f / act[2]).right);
  assert.equal(right.indexOf(Math.max(...right)), 14);
  assert.equal(right.indexOf(Math.min(...right)), 32);
});
test("a skater starts gliding right when the left foot pushes at frame 0, and left at frame 18", () => {
  const act = strideOf(acts, 4, false, 0),
    step = (f: number) => swayAt(act, (f + 1) / act[2]).right - swayAt(act, f / act[2]).right;
  assert.ok(step(1) > 0 && step(19) < 0);
});
test("without a skating motion people keep the walking one", () => {
  assert.equal(strideOf({ walk: acts.walk }, 4, true, 0)[1], 25);
});
test("hands behind the back only where that motion exists", () => {
  assert.equal(strideOf({ skate: acts.skate }, 3, true, 0)[0], 900);
  assert.equal(strideOf(acts, 3, true, 0)[0], 936);
});
test("a skater never touches the person who stands on the ice, and does not jump aside", () => {
  const { room } = rules.skaters;
  for (const over of [-1.2, -0.3, 0, 0.05, 0.9]) {
    for (const along of [-0.5, 0, 0.5])
      assert.ok(Math.abs(over + aside(along, over)) >= room - 1e-9, `${over} ${along}`);
    for (let a = -9; a < 9; a += 0.1) assert.ok(Math.abs(aside(a + 0.1, over) - aside(a, over)) < 0.05, `jump at ${a}`);
  }
  assert.equal(aside(0, 2), 0);
});
