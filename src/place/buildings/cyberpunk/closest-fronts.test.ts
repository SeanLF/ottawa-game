import assert from "node:assert/strict";
import { test } from "node:test";
import { closest, dressable } from "./closest-fronts.ts";
import type { Piece } from "./tower-geometry.ts";

const range = { reach: 100, most: 2, keep: 1.25, tallest: 24 },
  piece = (x: number, more: Partial<Piece> = {}): Piece => ({
    ...{ anchors: [0, 0, 0, 0], x, y: 0, z: 0, turn: 0, w: 30, d: 30, h: 80, cut: 0 },
    ...{ seed: 0, front: 0, lit: 0, tone: 0 },
    ...more,
  });
test("the nearest tower parts are dressed first, and no more than allowed", () => {
  const all = [piece(90), piece(10), piece(50), piece(400)];
  assert.deepEqual(closest(all, { x: 0, y: 0 }, range, new Set()), [1, 2]);
});
test("a dressed part stays a little past the reach, so that it does not blink", () => {
  const all = [piece(135)];
  assert.deepEqual(closest(all, { x: 0, y: 0 }, range, new Set()), []);
  assert.deepEqual(closest(all, { x: 0, y: 0 }, range, new Set([0])), [0]);
});
test("bridges, beacons, joints and thin parts keep their plain block", () => {
  for (const more of [{ front: 6 }, { front: 3 }, { h: 5 }, { w: 2 }])
    assert.equal(dressable(piece(0, more), range), false);
});
