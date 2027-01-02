import assert from "node:assert/strict";
import { test } from "node:test";
import { reach } from "../../../play/player/camera-collision.ts";
import { belly } from "./deck-underside.ts";

test("the lowest deck above him counts, the one he stands on does not", () => {
  assert.equal(belly([6, 12], 1, 0), 5);
  assert.equal(belly([6, 12], 1, 6), 11);
  assert.equal(belly([6], 1, 6), null);
  assert.equal(belly([], 1, 0), null);
});
test("the camera of a car under a bridge stays below the deck", () => {
  const lid = (x: number): number | null => (Math.abs(x) < 8 ? belly([6], 1, 0) : null),
    up = 6,
    k = reach(0, 0, 1.2, -9, 0, up, [], () => 0, [], lid);
  assert.ok(1.2 + up * k < 5 - 0.27, `${1.2 + up * k}`);
  assert.equal(
    reach(0, 0, 1.2, -9, 0, up, [], () => 0),
    1,
  );
});

test("a camera that passes wholly above a low bridge beside him stays where it is", () => {
  const lid = (x: number, _y: number, z: number): number | null => (x < -5 ? belly([3], 1, 0, z) : null);
  assert.equal(
    reach(0, 0, 1.2, -9, 0, 8, [], () => 0, [], lid),
    1,
  );
  assert.ok(reach(0, 0, 1.2, -9, 0, 1, [], () => 0, [], lid) < 0.7);
});
