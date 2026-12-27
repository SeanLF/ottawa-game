import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { hinged, leafOf, panels, pullOf } from "./leaf.ts";

const SIZES = [
  [0.72, 2.12],
  [1.14, 3],
  [2.09, 6.1],
] as const;
test("the panels of a door stay on the leaf, apart from each other, at every size in the city", () => {
  for (const [wide, high] of SIZES) {
    const all = panels(wide, high);
    for (const { x, y, w, h } of all)
      assert.ok(x > 0 && y > 0 && w > 0.1 && h > 0.1 && x + w < wide && y + h < high, `${wide} ${high}`);
    for (const [k, a] of all.entries())
      for (const b of all.slice(k + 1))
        assert.ok(a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y);
  }
});
test("a leaf fills its size, turns to the other side of the doorway, and its handle is at the free edge", () => {
  for (const [wide, high] of SIZES) {
    const size = new Vector3(),
      left = leafOf(wide, high),
      right = hinged(leafOf(wide, high), 1),
      pull = pullOf(wide, high);
    for (const g of [left, right, pull]) g.computeBoundingBox();
    left.boundingBox!.getSize(size);
    assert.ok(Math.abs(size.x - wide) < 0.01 && Math.abs(size.y - high) < 0.01, `${size.x} ${size.y}`);
    assert.ok(right.boundingBox!.max.x < 0.01 && right.boundingBox!.min.x < 0.01 - wide + 0.02);
    assert.ok(pull.boundingBox!.min.x > wide * 0.7 && pull.boundingBox!.max.y < high);
  }
});
