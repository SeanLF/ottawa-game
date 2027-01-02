import assert from "node:assert/strict";
import { test } from "node:test";
import { FOOT, liftOf, MARK, STREET, underOf } from "./tree-bases.ts";

const lawn = () => 255,
  path = (x: number) => (x > 63 ? 0 : 255);
const lowest = (mark: number, high: number, base: number) => base * high + liftOf(mark, high, base) * (1 - base);

test("a crown that reaches over the road is trimmed for traffic, though its trunk stands on grass", () =>
  assert.equal(underOf(60, 60, 4, 3, false, lawn), "street"));
test("a crown over a path is trimmed for walkers", () => assert.equal(underOf(60, 60, 4, 8, false, path), "foot"));
test("a crown over grass alone keeps its low branches", () => assert.equal(underOf(60, 60, 4, 8, false, lawn), "lawn"));
test("a willow over the water keeps its low branches", () => assert.equal(underOf(60, 60, 4, 8, true, path), "lawn"));
test("a grown tree clears a bus over the road and a walker over the path", () => {
  for (const high of [10, 14, 20]) {
    assert.ok(lowest(MARK.street, high, 0.25) >= STREET - 0.01);
    assert.ok(lowest(MARK.foot, high, 0.25) >= FOOT - 0.01);
  }
  assert.ok(lowest(MARK.foot, 9, 0.027) >= FOOT - 0.01);
  assert.equal(liftOf(MARK.lawn, 12, 0.25), 0);
});
