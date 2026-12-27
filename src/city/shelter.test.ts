import assert from "node:assert/strict";
import { test } from "node:test";
import { fromEdge, shelter } from "./shelter.ts";

const N = 65,
  flat = new Float32Array(N * N),
  ring = [
    [20, 40],
    [100, 40],
    [100, 70],
    [20, 70],
    [20, 40],
  ],
  over = (z: number) => (x: number, y: number) =>
    x > 20 && x < 100 && y > 40 && y < 70 ? { z, edge: fromEdge(ring, x, y) } : null,
  at = (s: Float32Array, x: number, y: number) => s[(y / 2) * N + x / 2];

test("nothing green grows in the middle under a wide bridge, and its edges still get light and rain", () => {
  const s = shelter(flat, N, 0, 0, over(8));
  assert.equal(at(s, 60, 56), 1);
  assert.ok(at(s, 60, 42) < 0.5);
  assert.equal(at(s, 60, 30), 0);
});
test("the higher the bridge, the further in the light reaches", () => {
  assert.ok(at(shelter(flat, N, 0, 0, over(20)), 60, 44) < at(shelter(flat, N, 0, 0, over(4)), 60, 44));
});
test("where the deck lies on the ground nothing is under it", () => {
  assert.equal(Math.max(...shelter(flat, N, 0, 0, over(0.4))), 0);
});
test("a block without a bridge has no shade", () => {
  assert.equal(Math.max(...shelter(flat, N, 0, 0, null)), 0);
});
