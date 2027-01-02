import assert from "node:assert/strict";
import { test } from "node:test";
import { partOf } from "./wheel-sectors.ts";

const ring = { inner: 116, outer: 231, air: 8, soft: 12 };
test("the first part lies at the top, the second at the right, and none leaves the ring", () => {
  const all = [0, 1, 2, 3].map((n) => partOf(n, 4, ring));
  assert.ok(all[0].name.y < -116 && Math.abs(all[0].name.x) < 0.01);
  assert.ok(all[1].name.x > 116 && Math.abs(all[1].name.y) < 0.01);
  for (const { box } of all) {
    assert.ok(box.x >= -231.01 && box.y >= -231.01 && box.x + box.width <= 231.01 && box.y + box.height <= 231.01);
  }
});
test("opposite parts are of one size, so no city looks smaller than another", () => {
  const [top, right, bottom, left] = [0, 1, 2, 3].map((n) => partOf(n, 4, ring).box);
  assert.ok(
    Math.abs(top.width - bottom.width) < 0.01 &&
      Math.abs(left.height - right.height) < 0.01 &&
      Math.abs(top.width - right.height) < 0.01,
  );
});
