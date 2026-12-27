import assert from "node:assert/strict";
import { test } from "node:test";
import { adisoke, ADISOKE_WALLS, along, FLOOR, roofAt, SOFFIT, TOP } from "./adisoke.mjs";
import { sheet } from "./sheet.mjs";

const drawn = (fine: boolean): { at: number[]; index: number[] } => {
  const s = sheet(0, 0);
  adisoke(s, 0, 0, fine);
  return s.heap.solid;
};
/** The corners of a model as places on the map: east, north, height. */
const corners = (at: number[]): number[][] =>
  Array.from({ length: at.length / 3 }, (_, k) => [at[k * 3], -at[k * 3 + 2], at[k * 3 + 1]]);
test("both models are whole and light enough", () => {
  for (const [fine, most] of [
    [true, 25000],
    [false, 6000],
  ] as const) {
    const { at, index } = drawn(fine);
    assert.ok(at.every(Number.isFinite));
    assert.ok(index.length / 3 < most, `${index.length / 3}`);
  }
});
test("the roof rises and falls, and leaves the glass storey room to stand in", () => {
  const high = Array.from({ length: 111 }, (_, s) => roofAt(s + 4, -20)),
    turns = high.slice(1, -1).filter((h, k) => (h - high[k]) * (high[k + 2] - h) < 0).length;
  assert.ok(turns >= 4, `${turns}`);
  assert.ok(Math.min(...high) - 0.95 > TOP + 2.4);
  assert.ok(Math.max(...high) < 29);
});
test("it stays inside its own ground: nothing hangs over the lanes of Albert Street", () => {
  const { at } = drawn(true),
    [ox, oy] = along(0, 0),
    out = Math.max(...corners(at).map(([x, y]) => (x - ox) * 0.864 - (y - oy) * 0.503));
  assert.ok(out > 0 && out < 6, `${out}`);
});
test("the canopy is high enough to walk under it, where the ground is highest too", () => {
  const outside = corners(drawn(true).at)
    .filter(([x, y]) => (x - along(0, 0)[0]) * 0.864 - (y - along(0, 0)[1]) * 0.503 > 2.6)
    .map(([, , z]) => z);
  assert.ok(ADISOKE_WALLS[0].length > 20);
  assert.ok(outside.length > 4);
  assert.ok(Math.min(...outside) >= FLOOR + SOFFIT - 0.01);
  assert.ok(FLOOR + SOFFIT - 65 > 3.5);
});
